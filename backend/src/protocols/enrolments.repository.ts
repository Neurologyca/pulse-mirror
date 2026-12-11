import { randomUUID } from "node:crypto";

// ─── Persistence seam ─────────────────────────────────────────────────────────
// In-memory enrolment store (the user's session history): lost when the process
// restarts. Replace this class with one backed by your own database (same
// public methods) and wire it in app.module.ts.
//
// It is also the security boundary of the Engine proxy: ownsUserProtocol()
// decides whether a signed-in user may touch an enrolment in Engine.

export interface EnrolmentRow {
  id: string;
  user_id: string;
  protocol_pid: string;
  protocol_name: string;
  user_protocol_id: string;
  protocol_mechanic_id: string;
  created_at: Date;
}

export class EnrolmentsRepository {
  private readonly rows: EnrolmentRow[] = [];

  async insert(input: {
    userId: string;
    protocolPid: string;
    protocolName: string;
    userProtocolId: string;
    protocolMechanicId: string;
  }): Promise<EnrolmentRow> {
    const row: EnrolmentRow = {
      id: randomUUID(),
      user_id: input.userId,
      protocol_pid: input.protocolPid,
      protocol_name: input.protocolName,
      user_protocol_id: input.userProtocolId,
      protocol_mechanic_id: input.protocolMechanicId,
      created_at: new Date(),
    };
    this.rows.push(row);
    return row;
  }

  /** Newest first. */
  async listByUser(userId: string, limit = 100): Promise<EnrolmentRow[]> {
    return this.rows
      .filter((r) => r.user_id === userId)
      .sort((a, b) => b.created_at.getTime() - a.created_at.getTime())
      .slice(0, limit);
  }

  async findByUserProtocolId(userId: string, userProtocolId: string): Promise<EnrolmentRow | null> {
    return this.rows.find((r) => r.user_id === userId && r.user_protocol_id === userProtocolId) ?? null;
  }

  async ownsUserProtocol(userId: string, userProtocolId: string): Promise<boolean> {
    return (await this.findByUserProtocolId(userId, userProtocolId)) !== null;
  }
}
