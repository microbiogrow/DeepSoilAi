import Database from 'better-sqlite3';

export class OutboxRepository {
  constructor(private db: Database.Database) {}

  enqueue(op: string, type: string, entityId: string, payload: any, version?: number, updatedAt?: string): number {
    const now = new Date().toISOString();
    const result = this.db.prepare(`
      INSERT INTO sync_outbox (op, type, entity_id, payload, version, updated_at, status, created_at)
      VALUES (?,?,?,?,?,?,'pending',?)
    `).run(op, type, entityId, payload ? JSON.stringify(payload) : null, version ?? null, updatedAt ?? now, now);
    return Number(result.lastInsertRowid);
  }

  getPending(limit = 50): Array<{ id: number; op: string; type: string; entity_id: string; payload: any; version: number | null; updated_at: string }> {
    const rows = this.db.prepare(
      `SELECT id, op, type, entity_id, payload, version, updated_at FROM sync_outbox WHERE status='pending' ORDER BY created_at LIMIT ?`
    ).all(limit) as any[];
    return rows.map((r: any) => ({
      id: r.id, op: r.op, type: r.type, entity_id: r.entity_id,
      payload: r.payload ? JSON.parse(r.payload) : null,
      version: r.version ?? null, updated_at: r.updated_at
    }));
  }

  markResult(ids: number[], status: string, lastError?: string): void {
    const placeholders = ids.map(() => '?').join(',');
    this.db.prepare(
      `UPDATE sync_outbox SET status=?, last_error=?, retries=CASE WHEN ? THEN retries+1 ELSE retries END WHERE id IN (${placeholders})`
    ).run(status, lastError ?? null, lastError ? 1 : null, ...ids);
  }

  list(status?: string, limit = 200): Array<{ id: number; op: string; type: string; entity_id: string; status: string; retries: number; last_error: string | null; created_at: string; updated_at: string }> {
    const sql = status
      ? `SELECT * FROM sync_outbox WHERE status=? ORDER BY created_at LIMIT ?`
      : `SELECT * FROM sync_outbox ORDER BY created_at LIMIT ?`;
    const rows = (status ? this.db.prepare(sql).all(status, limit) : this.db.prepare(sql).all(limit)) as any[];
    return rows.map((r: any) => ({
      id: r.id, op: r.op, type: r.type, entity_id: r.entity_id, status: r.status,
      retries: r.retries, last_error: r.last_error ?? null,
      created_at: r.created_at, updated_at: r.updated_at
    }));
  }

  retry(id: number): void {
    this.db.prepare("UPDATE sync_outbox SET status='pending', last_error=NULL WHERE id=?").run(id);
  }

  cancel(id: number): void {
    this.db.prepare("UPDATE sync_outbox SET status='error', last_error=COALESCE(last_error,'cancelled by user') WHERE id=?").run(id);
  }

  /**
   * Older builds treated clientVersion === serverVersion as STALE_WRITE and
   * parked the row as a permanent error. The backend now accepts equal versions
   * as an idempotent no-op, so requeue those legacy rows once on startup.
   */
  requeueEqualVersionErrors(): number {
    const rows = this.db.prepare(
      "SELECT id, last_error FROM sync_outbox WHERE status='error' AND last_error LIKE '%STALE_WRITE%'"
    ).all() as Array<{ id: number; last_error: string | null }>;

    const requeue = this.db.transaction((items: Array<{ id: number; last_error: string | null }>) => {
      let count = 0;
      const update = this.db.prepare(
        "UPDATE sync_outbox SET status='pending', retries=0, last_error=NULL, updated_at=? WHERE id=?"
      );
      for (const row of items) {
        const match = /"clientVersion"\s*:\s*(\d+)[\s\S]*?"serverVersion"\s*:\s*(\d+)/.exec(
          row.last_error || '',
        );
        if (!match) continue;
        if (Number(match[1]) !== Number(match[2])) continue;
        update.run(new Date().toISOString(), row.id);
        count += 1;
      }
      return count;
    });

    return requeue(rows);
  }
}
