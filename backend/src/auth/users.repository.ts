import { randomUUID } from "node:crypto";

// ─── Persistence seam ─────────────────────────────────────────────────────────
// In-memory user store: everything is lost when the process restarts. Replace
// this class with one backed by your own database (same public methods) and
// wire it in app.module.ts. Nothing else in the backend knows how users are kept.

export type Language = "en" | "es";

export interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  display_name: string;
  language: Language;
  // The person's id in Engine (externalId); null until it is first needed.
  engine_external_id: string | null;
  created_at: Date;
  last_login_at: Date | null;
}

export interface PublicUser {
  id: string;
  email: string;
  displayName: string;
  language: Language;
  engineUserId: string | null;
}

export function toPublicUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    language: row.language,
    engineUserId: row.engine_external_id,
  };
}

export class UsersRepository {
  private readonly rows = new Map<string, UserRow>();

  async findByEmail(email: string): Promise<UserRow | null> {
    const wanted = email.trim().toLowerCase();
    for (const row of this.rows.values()) {
      if (row.email.toLowerCase() === wanted) return row;
    }
    return null;
  }

  async findById(id: string): Promise<UserRow | null> {
    return this.rows.get(id) ?? null;
  }

  async create(input: { email: string; passwordHash: string; displayName: string; language: Language }): Promise<UserRow> {
    if (await this.findByEmail(input.email)) throw new Error(`A user with email ${input.email} already exists`);
    const row: UserRow = {
      id: randomUUID(),
      email: input.email.trim(),
      password_hash: input.passwordHash,
      display_name: input.displayName.trim(),
      language: input.language,
      engine_external_id: null,
      created_at: new Date(),
      last_login_at: null,
    };
    this.rows.set(row.id, row);
    return row;
  }

  // The person's own language (interface and interpretation).
  async setLanguage(id: string, language: Language): Promise<UserRow | null> {
    const row = this.rows.get(id);
    if (!row) return null;
    row.language = language;
    return row;
  }

  async touchLogin(id: string): Promise<void> {
    const row = this.rows.get(id);
    if (row) row.last_login_at = new Date();
  }

  // Sets the Engine id only if it is still empty, so two concurrent first
  // enrolments cannot leave the user pointing at two Engine people. Returns
  // the id that ended up stored. A database implementation must keep this
  // atomic (for example UPDATE ... SET col = COALESCE(col, $2) RETURNING col).
  async claimEngineExternalId(id: string, externalId: string): Promise<string> {
    const row = this.rows.get(id);
    if (!row) throw new Error(`User ${id} not found`);
    row.engine_external_id ??= externalId;
    return row.engine_external_id;
  }
}
