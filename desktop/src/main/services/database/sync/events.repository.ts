import Database from 'better-sqlite3';
import { SamplesRepository } from '../samples.repository';
import { SlidesRepository } from '../slides.repository';

interface SyncEventRecord {
  id: string; type: string; version?: number | null; updatedAt: string; data: any;
}

interface TombstoneRecord {
  id: string; type: string; deletedAt: string;
}

interface SyncDelta {
  cursor: string | null;
  created: SyncEventRecord[];
  updated: SyncEventRecord[];
  tombstones: TombstoneRecord[];
}

export class EventsRepository {
  constructor(
    private db: Database.Database,
    private samplesRepo: SamplesRepository,
    private slidesRepo: SlidesRepository
  ) {}

  saveSyncDelta(delta: SyncDelta): { created: number; updated: number; deleted: number; cursor: string | null } {
    const insertEvent = (op: string, type: string, entityId: string, ts: string, payload: any) => {
      this.db.prepare('INSERT INTO sync_events (op, type, entity_id, ts, payload) VALUES (?,?,?,?,?)')
        .run(op, type, entityId, ts, payload ? JSON.stringify(payload) : null);
    };

    let createdCount = 0, updatedCount = 0, deletedCount = 0;

    for (const c of delta.created || []) {
      insertEvent('created', c.type, c.id, c.updatedAt, c.data);
      this.applyDomainUpsert(c);
      createdCount++;
    }
    for (const u of delta.updated || []) {
      insertEvent('updated', u.type, u.id, u.updatedAt, u.data);
      this.applyDomainUpsert(u);
      updatedCount++;
    }
    for (const t of delta.tombstones || []) {
      insertEvent('deleted', t.type, t.id, t.deletedAt, null);
      this.applyDomainDelete(t.type, t.id);
      deletedCount++;
    }

    if (delta.cursor) {
      this.db.prepare(
        'INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value'
      ).run('last_cursor', delta.cursor);
    }

    return { created: createdCount, updated: updatedCount, deleted: deletedCount, cursor: delta.cursor || null };
  }

  getStats(): { created: number; updated: number; deleted: number; cursor: string | null } {
    const count = (op: string) => (this.db.prepare('SELECT COUNT(*) as c FROM sync_events WHERE op = ?').get(op) as any)?.c || 0;
    const cursorRow = this.db.prepare("SELECT value FROM sync_state WHERE key = 'last_cursor'").get() as any;
    return {
      created: count('created'), updated: count('updated'), deleted: count('deleted'),
      cursor: cursorRow?.value || null
    };
  }

  private applyDomainUpsert(rec: SyncEventRecord): void {
    if (rec.type === 'sample') this.samplesRepo.upsert(rec);
    else if (rec.type === 'slide') this.slidesRepo.upsert(rec);
  }

  private applyDomainDelete(type: string, id: string): void {
    if (type === 'sample') this.samplesRepo.remove(id);
    else if (type === 'slide') this.slidesRepo.remove(id);
  }
}
