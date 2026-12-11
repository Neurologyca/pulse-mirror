import { HttpException } from "@nestjs/common";
import { EngineAdminError, type ProtocolSummary } from "@neurologyca/capture-server";
import type { UserRow, UsersRepository } from "../auth/users.repository.js";
import type { EngineService } from "../engine/engine.service.js";
import type { EnrolmentsRepository } from "./enrolments.repository.js";
import { ProtocolsService } from "./protocols.service.js";

const hiring: ProtocolSummary = {
  pid: "pid-hiring",
  name: "Speech Hiring - full battery",
  objective: "Interview",
  status: "published",
  interpreted: true,
  group: { pid: "g1", name: "Speech Hiring", contextId: "ctx-hiring", targetConstellationHciId: "hci", interpreted: true },
  positions: [{ order: 1, mechanicName: "HIRING_INTERVIEW_BATTERY", cadenceSeconds: null, steps: ["hiring_question_l1", "hiring_answer"] }],
};
const baseline: ProtocolSummary = { ...hiring, pid: "pid-baseline", name: "Baseline", group: null };
const draft: ProtocolSummary = { ...hiring, pid: "pid-draft", name: "Draft", status: "draft" };
const oldWellness: ProtocolSummary = {
  ...hiring,
  pid: "pid-old-wellness",
  name: "Wellness On-Demand check-in",
  group: { pid: "group-old-wellness", name: "WMH Check-in", contextId: "ctx-wmh", targetConstellationHciId: null, interpreted: true },
};
const competitiveWeek: ProtocolSummary = {
  ...hiring,
  pid: "pid-week",
  name: "Light Week — One Fixture",
  group: { pid: "group-week", name: "Competitive Week Wellness", contextId: "ctx-week", targetConstellationHciId: null, interpreted: true },
};

// Example group pids an operator could hide with HIDDEN_PROTOCOL_GROUP_PIDS.
const HIDDEN_GROUPS = ["group-old-wellness", "group-week"];

function setup(user: Partial<UserRow> = {}, hiddenGroupPids: string[] = HIDDEN_GROUPS) {
  const row: UserRow = {
    id: "11111111-2222-3333-4444-555555555555",
    email: "alex@example.com",
    password_hash: "x",
    display_name: "Alex",
    language: "es",
    engine_external_id: null,
    created_at: new Date(0),
    last_login_at: null,
    ...user,
  };
  const admin = {
    createUser: vi.fn().mockResolvedValue({}),
    updateUser: vi.fn().mockResolvedValue(undefined),
    enrol: vi.fn().mockResolvedValue({ userProtocolId: "up-1", status: "active" }),
    getNextPosition: vi.fn().mockResolvedValue({ userProtocolId: "up-1", protocolMechanicId: "pm-1", order: 1, mechanicName: "HIRING_INTERVIEW_BATTERY" }),
    listEnrolments: vi.fn().mockResolvedValue([]),
  };
  const engine = {
    configured: true,
    requireAdmin: () => admin,
    listProtocols: vi.fn().mockResolvedValue([hiring, baseline, draft]),
    tenantKit: vi.fn().mockResolvedValue({ kind: "context", config: { engineBaseUrl: "/engine", taxonomy: { contextId: "ctx-hiring" } }, pending: [], env: {}, notices: [] }),
  };
  const users = {
    findById: vi.fn().mockImplementation(async () => row),
    setLanguage: vi.fn().mockImplementation(async (_id: string, language: "en" | "es") => {
      row.language = language;
      return row;
    }),
    claimEngineExternalId: vi.fn().mockImplementation(async (_id: string, ext: string) => {
      row.engine_external_id ??= ext;
      return row.engine_external_id;
    }),
  };
  const enrolments = {
    insert: vi.fn().mockResolvedValue({}),
    listByUser: vi.fn().mockResolvedValue([]),
  };
  const service = new ProtocolsService(
    engine as unknown as EngineService,
    users as unknown as UsersRepository,
    enrolments as unknown as EnrolmentsRepository,
    { engineUserRole: null, engineUserAudience: null, hiddenGroupPids },
  );
  return { service, admin, engine, users, enrolments, row };
}

describe("ProtocolsService.listProtocols", () => {
  it("offers only published protocols and hides Baseline", async () => {
    const { service } = setup();
    const list = await service.listProtocols();
    expect(list.map((p) => p.pid)).toEqual(["pid-hiring"]);
    expect(list[0].group?.contextId).toBe("ctx-hiring");
  });

  it("hides the protocols of hidden groups (old Wellness, Competitive Week)", async () => {
    const { service, engine } = setup();
    engine.listProtocols.mockResolvedValue([hiring, oldWellness, competitiveWeek]);
    expect((await service.listProtocols()).map((p) => p.pid)).toEqual(["pid-hiring"]);
  });
});

describe("ProtocolsService.enrol", () => {
  it("creates the Engine person once, with an opaque id and the user's language", async () => {
    const { service, admin, row } = setup();
    const res = await service.enrol(row.id, "pid-hiring");

    expect(admin.createUser).toHaveBeenCalledTimes(1);
    const input = admin.createUser.mock.calls[0][0];
    expect(input.externalId).toMatch(/^[0-9a-f-]{36}$/);
    expect(input.name).not.toContain("@");
    expect(input.narrative).toEqual({ language: "es" });
    expect(admin.enrol).toHaveBeenCalledWith(input.externalId, "pid-hiring");
    expect(res).toMatchObject({
      userProtocolId: "up-1",
      protocolMechanicId: "pm-1",
      protocol: { pid: "pid-hiring", name: "Speech Hiring - full battery" },
      tenant: { engineBaseUrl: "/engine", taxonomy: { contextId: "ctx-hiring" } },
    });

    await service.enrol(row.id, "pid-hiring");
    expect(admin.createUser).toHaveBeenCalledTimes(1);
  });

  it("records the enrolment so the proxy can authorise it", async () => {
    const { service, enrolments, row } = setup();
    await service.enrol(row.id, "pid-hiring");
    expect(enrolments.insert).toHaveBeenCalledWith({
      userId: row.id,
      protocolPid: "pid-hiring",
      protocolName: "Speech Hiring - full battery",
      userProtocolId: "up-1",
      protocolMechanicId: "pm-1",
    });
  });

  it("treats an Engine person that already exists as created", async () => {
    const { service, admin, row } = setup();
    admin.createUser.mockRejectedValueOnce(new EngineAdminError("E_USER_EXISTS", "exists", { status: 409 }));
    await expect(service.enrol(row.id, "pid-hiring")).resolves.toMatchObject({ userProtocolId: "up-1" });
  });

  it("creates the Engine person and retries when the claimed id never reached Engine", async () => {
    const { service, admin, row } = setup({ engine_external_id: "99999999-8888-7777-6666-555555555555" });
    admin.enrol.mockRejectedValueOnce(new EngineAdminError("E_USER_UNKNOWN", "unknown", { status: 404 }));
    await service.enrol(row.id, "pid-hiring");
    expect(admin.createUser).toHaveBeenCalledWith(expect.objectContaining({ externalId: row.engine_external_id }));
    expect(admin.enrol).toHaveBeenCalledTimes(2);
  });

  it("refuses unknown, draft and Baseline protocols", async () => {
    const { service, row } = setup();
    for (const pid of ["nope", "pid-draft", "pid-baseline"]) {
      await expect(service.enrol(row.id, pid)).rejects.toMatchObject({ status: 404 });
    }
  });

  it("enrols Measurement with its own kit and says it is not interpreted", async () => {
    const measurement: ProtocolSummary = {
      ...hiring,
      pid: "pid-measurement",
      name: "Measurement",
      interpreted: false,
      group: { pid: "g-m", name: "Measurement", contextId: null, targetConstellationHciId: null, interpreted: false },
    };
    const { service, engine, row } = setup();
    engine.listProtocols.mockResolvedValue([hiring, measurement]);
    engine.tenantKit.mockResolvedValueOnce({ kind: "measurement", config: { engineBaseUrl: "/engine", taxonomy: { contextId: "measurement" } }, pending: [], env: {}, notices: [] });
    const res = await service.enrol(row.id, "pid-measurement");
    expect(res).toMatchObject({ interpreted: false, tenant: { taxonomy: { contextId: "measurement" } } });
    expect((await service.listProtocols()).find((p) => p.pid === "pid-measurement")?.interpreted).toBe(false);
  });

  it("marks a context protocol as interpreted", async () => {
    const { service, row } = setup();
    expect((await service.enrol(row.id, "pid-hiring")).interpreted).toBe(true);
  });

  it("asks for the kit before enrolling, so a failed kit leaves no enrolment", async () => {
    const { service, engine, admin, enrolments, row } = setup();
    engine.tenantKit.mockRejectedValueOnce(new EngineAdminError("E_KIT_NO_CONTEXT", "no context", { status: 502 }));
    await expect(service.enrol(row.id, "pid-hiring")).rejects.toBeInstanceOf(HttpException);
    expect(admin.enrol).not.toHaveBeenCalled();
    expect(enrolments.insert).not.toHaveBeenCalled();
  });

  it("refuses protocols of hidden groups with 404 E_PROTOCOL_UNKNOWN, before enrolling", async () => {
    const { service, engine, admin, row } = setup();
    engine.listProtocols.mockResolvedValue([hiring, oldWellness, competitiveWeek]);
    for (const pid of ["pid-old-wellness", "pid-week"]) {
      const err = (await service.enrol(row.id, pid).catch((e: unknown) => e)) as HttpException;
      expect(err.getStatus()).toBe(404);
      expect(err.getResponse()).toMatchObject({ code: "E_PROTOCOL_UNKNOWN" });
    }
    expect(admin.enrol).not.toHaveBeenCalled();
  });

  it("answers 409 when the enrolment has no position to capture", async () => {
    const { service, admin, enrolments, row } = setup();
    admin.getNextPosition.mockResolvedValueOnce(null);
    const err = await service.enrol(row.id, "pid-hiring").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(HttpException);
    expect((err as HttpException).getStatus()).toBe(409);
    expect(enrolments.insert).not.toHaveBeenCalled();
  });

  it("maps a deprecated protocol to 409 without leaking Engine's raw body", async () => {
    const { service, admin, row } = setup();
    admin.enrol.mockRejectedValueOnce(new EngineAdminError("E_PROTOCOL_DEPRECATED", "deprecated", { status: 409, cause: { secret: "raw" } }));
    const err = (await service.enrol(row.id, "pid-hiring").catch((e: unknown) => e)) as HttpException;
    expect(err.getStatus()).toBe(409);
    expect(JSON.stringify(err.getResponse())).not.toContain("raw");
    // Only the code reaches the page, never Engine's message.
    expect(err.getResponse()).toEqual({ code: "E_PROTOCOL_DEPRECATED" });
  });
});

describe("ProtocolsService.setLanguage", () => {
  it("saves the language and sets it as the Engine person's narrative language", async () => {
    const { service, admin, users, row } = setup({ engine_external_id: "ext-1" });
    await service.setLanguage(row.id, "en");
    expect(users.setLanguage).toHaveBeenCalledWith(row.id, "en");
    expect(admin.updateUser).toHaveBeenCalledWith("ext-1", { narrative: { language: "en" } });
  });

  it("only saves it when the person is not in Engine yet (created later with it)", async () => {
    const { service, admin, row } = setup();
    await service.setLanguage(row.id, "en");
    expect(admin.updateUser).not.toHaveBeenCalled();
  });
});

describe("ProtocolsService.ensureEngineUserFor", () => {
  it("creates the Engine person once and returns the same id afterwards", async () => {
    const { service, admin, row } = setup();
    const first = await service.ensureEngineUserFor(row.id);
    const second = await service.ensureEngineUserFor(row.id);
    expect(first.engineUserId).toBe(second.engineUserId);
    expect(admin.createUser).toHaveBeenCalledTimes(1);
  });
});

describe("ProtocolsService.history", () => {
  it("joins our enrolments with Engine's state and survives an Engine failure", async () => {
    const { service, admin, enrolments, row } = setup({ engine_external_id: "ext-1" });
    enrolments.listByUser.mockResolvedValue([
      { user_protocol_id: "up-1", protocol_mechanic_id: "pm-1", protocol_pid: "pid-hiring", protocol_name: "Hiring", created_at: new Date("2026-10-22T10:00:00Z") },
    ]);
    admin.listEnrolments.mockResolvedValueOnce([{ userProtocolId: "up-1", status: "completed", sessionsCompleted: 1, totalSessions: 1 }]);
    expect(await service.history(row.id)).toEqual([
      expect.objectContaining({ userProtocolId: "up-1", status: "completed", sessionsCompleted: 1, createdAt: "2026-10-22T10:00:00.000Z", contextId: "ctx-hiring" }),
    ]);

    admin.listEnrolments.mockRejectedValueOnce(new Error("down"));
    expect((await service.history(row.id))[0].status).toBeNull();
  });

  it("adds each enrolment's context from Engine's catalogue (for the Wellness crisis help)", async () => {
    const { service, enrolments, row } = setup({ engine_external_id: "ext-1" });
    enrolments.listByUser.mockResolvedValue([
      { user_protocol_id: "up-1", protocol_mechanic_id: "pm-1", protocol_pid: "pid-hiring", protocol_name: "Hiring", created_at: new Date("2026-10-22T10:00:00Z") },
    ]);
    expect((await service.history(row.id))[0].contextId).toBe("ctx-hiring");
  });

  it("hides enrolments whose capture never completed", async () => {
    const { service, admin, enrolments, row } = setup({ engine_external_id: "ext-1" });
    const at = new Date("2026-10-23T15:00:00Z");
    enrolments.listByUser.mockResolvedValue([
      { user_protocol_id: "done", protocol_mechanic_id: "pm", protocol_pid: "p", protocol_name: "Hiring", created_at: at },
      { user_protocol_id: "empty", protocol_mechanic_id: "pm", protocol_pid: "p", protocol_name: "Hiring", created_at: at },
    ]);
    admin.listEnrolments.mockResolvedValueOnce([
      { userProtocolId: "done", status: "active", sessionsCompleted: 1, totalSessions: 1 },
      { userProtocolId: "empty", status: "active", sessionsCompleted: 0, totalSessions: 1 },
    ]);
    expect((await service.history(row.id)).map((h) => h.userProtocolId)).toEqual(["done"]);
  });
});
