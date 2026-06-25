import Database from 'better-sqlite3';
import { ConflictEntry } from '../types';

export class ConflictsRepository {
  constructor(private db: Database.Database) {}

  add(type: string, entityId: string, clientVersion: number | null, serverVersion: number | null,
      message: string, payload: any): void {
    const now = new Date().toISOString();
    this.db.prepare(`
      INSERT INTO sync_conflicts (type, entity_id, client_version, server_version, message, payload, created_at)
      VALUES (?,?,?,?,?,?,?)
    `).run(type, entityId, clientVersion ?? null, serverVersion ?? null, message,
           payload ? JSON.stringify(payload) : null, now);
  }

  list(): Array<ConflictEntry & { client_version: number | null; server_version: number | null }> {
    const rows = this.db.prepare('SELECT * FROM sync_conflicts ORDER BY created_at DESC LIMIT 100').all() as any[];
    return rows.map((r: any) => ({
      id: r.id, type: r.type, entity_id: r.entity_id,
      client_version: r.client_version ?? null, server_version: r.server_version ?? null,
      message: r.message, payload: r.payload ? JSON.parse(r.payload) : null
    }));
  }

  resolve(conflictId: number, action: 'accept_server' | 'force_client', enqueueCb: (conflict: any) => void): void {
    const conflict = this.db.prepare('SELECT * FROM sync_conflicts WHERE id = ?').get(conflictId) as any;
    if (!conflict) return;
    if (action === 'force_client' && enqueueCb) {
      enqueueCb(conflict);
    }
    this.db.prepare('DELETE FROM sync_conflicts WHERE id = ?').run(conflictId);
  }
}
