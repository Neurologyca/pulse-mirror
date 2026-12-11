import { randomUUID } from "node:crypto";
import { HttpException, HttpStatus } from "@nestjs/common";
import { EngineAdminError, type Enrolment, type KitGap, type TenantConfigShape } from "@neurologyca/capture-server";
import type { Env } from "../config/env.js";
import { UsersRepository, type Language, type UserRow } from "../auth/users.repository.js";
import { EngineService, toHttpError } from "../engine/engine.service.js";
import { EnrolmentsRepository } from "./enrolments.repository.js";

// Engine's own technical protocols: never offered as a session in the home.
const HIDDEN_PROTOCOL_NAMES = new Set(["Baseline"]);

// Whether the app offers a protocol of Engine's catalogue: the catalogue and
// enrol() both go through this one check. Groups listed in
// HIDDEN_PROTOCOL_GROUP_PIDS are never offered.
function isOffered(
  p: { status: string; name: string; group: { pid: string } | null },
  hiddenGroupPids: ReadonlySet<string>,
): boolean {
  return p.status === "published" && !HIDDEN_PROTOCOL_NAMES.has(p.name) && !(p.group && hiddenGroupPids.has(p.group.pid));
}

export interface ProtocolCard {
  pid: string;
  name: string;
  objective: string | null;
  // false for a protocol that is measured but never interpreted (Measurement);
  // null when Engine's catalogue does not say.
  interpreted: boolean | null;
  group: { pid: string; name: string; contextId: string | null } | null;
  positions: { order: number; mechanicName: string; steps: string[] }[];
}

export interface EnrolResponse {
  userProtocolId: string;
  protocolMechanicId: string;
  mechanicName: string | null;
  protocol: { pid: string; name: string };
  // false for Measurement (kit.kind === 'measurement'): capture with
  // triggerAnalysis: false and never ask for an interpretation.
  interpreted: boolean;
  // The page builds its SDK client from this (createProtocolClient({ tenant })).
  tenant: TenantConfigShape;
  // Decisions the kit could not take (for example a subcontext per mechanic).
  pending: KitGap[];
}

export interface HistoryItem {
  userProtocolId: string;
  protocolMechanicId: string;
  protocol: { pid: string; name: string };
  // The protocol's interpretation context (e.g. "wellness"), from Engine's whole
  // catalogue (archived protocols included); null when unknown. The results
  // page shows the crisis help for Wellness by it, never by name.
  contextId: string | null;
  createdAt: string;
  // From Engine when it answers; null when it is not configured or failed.
  status: string | null;
  sessionsCompleted: number | null;
  totalSessions: number | null;
}

export class ProtocolsService {
  constructor(
    private readonly engine: EngineService,
    private readonly users: UsersRepository,
    private readonly enrolments: EnrolmentsRepository,
    private readonly env: Pick<Env, "engineUserRole" | "engineUserAudience"> & Partial<Pick<Env, "hiddenGroupPids">>,
  ) {
    this.hiddenGroupPids = new Set(env.hiddenGroupPids ?? []);
  }

  private readonly hiddenGroupPids: ReadonlySet<string>;

  async listProtocols(): Promise<ProtocolCard[]> {
    try {
      const library = await this.engine.listProtocols();
      return library
        .filter((p) => isOffered(p, this.hiddenGroupPids))
        .map((p) => ({
          pid: p.pid,
          name: p.name,
          objective: p.objective,
          interpreted: p.interpreted,
          group: p.group ? { pid: p.group.pid, name: p.group.name, contextId: p.group.contextId } : null,
          positions: p.positions.map((pos) => ({ order: pos.order, mechanicName: pos.mechanicName, steps: pos.steps })),
        }));
    } catch (error) {
      throw toHttpError(error);
    }
  }

  // Creates the person in Engine the first time they need to exist there. The
  // id is claimed in our user store first, so concurrent calls agree on one id.
  async ensureEngineUser(user: UserRow): Promise<string> {
    if (user.engine_external_id) return user.engine_external_id;
    const externalId = await this.users.claimEngineExternalId(user.id, randomUUID());
    await this.createEngineUser(user, externalId);
    return externalId;
  }

  private async createEngineUser(user: UserRow, externalId: string): Promise<void> {
    const admin = this.engine.requireAdmin();
    try {
      await admin.createUser({
        externalId,
        // Engine only needs a label; the email never leaves this backend.
        name: `user-${user.id.slice(0, 8)}`,
        narrative: { language: user.language },
        ...(this.env.engineUserRole ? { role: this.env.engineUserRole } : {}),
        ...(this.env.engineUserAudience ? { audience: this.env.engineUserAudience } : {}),
      });
    } catch (error) {
      if (error instanceof EngineAdminError && error.code === "E_USER_EXISTS") return;
      throw error;
    }
  }

  // The baseline belongs to the Engine person, so capturing one before the
  // first session needs that person to exist.
  async ensureEngineUserFor(userId: string): Promise<{ engineUserId: string }> {
    const user = await this.users.findById(userId);
    if (!user) throw new HttpException({ code: "E_UNAUTHENTICATED" }, HttpStatus.UNAUTHORIZED);
    try {
      return { engineUserId: await this.ensureEngineUser(user) };
    } catch (error) {
      throw toHttpError(error);
    }
  }

  // Saves the language in the user store and, when the person already exists in Engine,
  // on its narrative: Engine writes the interpretation in narrative.language.
  // An interpretation already written keeps its language (regenerating it is
  // billed, so that is never done here).
  async setLanguage(userId: string, language: Language): Promise<void> {
    const user = await this.users.setLanguage(userId, language);
    if (!user) throw new HttpException({ code: "E_UNAUTHENTICATED" }, HttpStatus.UNAUTHORIZED);
    if (!user.engine_external_id || !this.engine.configured) return;
    try {
      await this.engine.requireAdmin().updateUser(user.engine_external_id, { narrative: { language } });
    } catch (error) {
      // The id was claimed but the person never reached Engine: it is created
      // later with this language (createEngineUser reads users.language).
      if (error instanceof EngineAdminError && error.code === "E_USER_UNKNOWN") return;
      throw toHttpError(error);
    }
  }

  async enrol(userId: string, protocolPid: string): Promise<EnrolResponse> {
    const user = await this.users.findById(userId);
    if (!user) throw new HttpException({ code: "E_UNAUTHENTICATED" }, HttpStatus.UNAUTHORIZED);
    const admin = this.engine.requireAdmin();

    try {
      const protocol = (await this.engine.listProtocols()).find((p) => p.pid === protocolPid);
      if (!protocol || !isOffered(protocol, this.hiddenGroupPids)) {
        throw new HttpException({ code: "E_PROTOCOL_UNKNOWN" }, HttpStatus.NOT_FOUND);
      }

      // The kit first: if it fails, no enrolment is left behind in Engine.
      const kit = await this.engine.tenantKit(protocolPid);

      const externalId = await this.ensureEngineUser(user);
      let enrolment: { userProtocolId: string };
      try {
        enrolment = await admin.enrol(externalId, protocolPid);
      } catch (error) {
        // The id was claimed but the Engine user was never created (an earlier
        // createUser failed half-way): create it now and try once more.
        if (!(error instanceof EngineAdminError) || error.code !== "E_USER_UNKNOWN") throw error;
        await this.createEngineUser(user, externalId);
        enrolment = await admin.enrol(externalId, protocolPid);
      }

      const next = await admin.getNextPosition(enrolment.userProtocolId);
      if (!next) {
        throw new HttpException({ code: "E_NO_POSITION", message: "The enrolment has no position to capture" }, HttpStatus.CONFLICT);
      }

      await this.enrolments.insert({
        userId: user.id,
        protocolPid,
        protocolName: protocol.name,
        userProtocolId: next.userProtocolId,
        protocolMechanicId: next.protocolMechanicId,
      });

      return {
        userProtocolId: next.userProtocolId,
        protocolMechanicId: next.protocolMechanicId,
        mechanicName: next.mechanicName,
        protocol: { pid: protocol.pid, name: protocol.name },
        interpreted: kit.kind !== "measurement",
        tenant: kit.config,
        pending: kit.pending,
      };
    } catch (error) {
      throw toHttpError(error);
    }
  }

  async history(userId: string): Promise<HistoryItem[]> {
    const rows = await this.enrolments.listByUser(userId);
    const user = await this.users.findById(userId);

    let engineState = new Map<string, Enrolment>();
    if (this.engine.configured && user?.engine_external_id) {
      try {
        const list = await this.engine.requireAdmin().listEnrolments(user.engine_external_id);
        engineState = new Map(list.map((e) => [e.userProtocolId, e]));
      } catch (error) {
        // The history still answers from our own store.
        console.warn("[history] Engine listEnrolments failed:", (error as Error).message);
      }
    }

    // An enrolment whose capture never completed (cancelled, abandoned, or the
    // page left before capturing) has nothing to show. Only filtered when
    // Engine answered: without its state every row is kept.
    const visible = engineState.size > 0
      ? rows.filter((r) => (engineState.get(r.user_protocol_id)?.sessionsCompleted ?? 0) > 0)
      : rows;

    // Contexts by protocol pid, from the unfiltered catalogue (cached 1 min).
    let contexts = new Map<string, string | null>();
    if (this.engine.configured) {
      try {
        contexts = new Map((await this.engine.listProtocols()).map((p) => [p.pid, p.group?.contextId ?? null]));
      } catch {
        // The history still answers; the contexts stay unknown.
      }
    }

    return visible.map((r) => {
      const state = engineState.get(r.user_protocol_id);
      return {
        userProtocolId: r.user_protocol_id,
        protocolMechanicId: r.protocol_mechanic_id,
        protocol: { pid: r.protocol_pid, name: r.protocol_name },
        contextId: contexts.get(r.protocol_pid) ?? null,
        createdAt: r.created_at.toISOString(),
        status: state?.status ?? null,
        sessionsCompleted: state?.sessionsCompleted ?? null,
        totalSessions: state?.totalSessions ?? null,
      };
    });
  }
}
