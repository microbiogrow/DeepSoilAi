import Database from 'better-sqlite3';
import { nowISO } from './utils';

const EQUIPMENT_KEY = 'current_equipment';

export class EquipmentRepository {
  constructor(private db: Database.Database) {}

  private getState(key: string): string | undefined {
    const row = this.db.prepare('SELECT value FROM sync_state WHERE key = ?').get(key) as { value: string } | undefined;
    return row?.value;
  }

  private setState(key: string, value: string): void {
    this.db.prepare('INSERT INTO sync_state (key, value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value')
      .run(key, value);
  }

  getCurrent(): Record<string, any> {
    const raw = this.getState(EQUIPMENT_KEY);
    if (!raw) return {};
    try { return JSON.parse(raw); } catch { return {}; }
  }

  setCurrent(equipment: Record<string, any>): { ok: true } {
    this.setState(EQUIPMENT_KEY, JSON.stringify(equipment || {}));
    return { ok: true };
  }

  setEntityEquipment(entityType: 'sample'|'slide'|'frame'|'media', entityId: string,
                     equipment: { microscope?: string; camera?: string; computer?: string }): void {
    const now = nowISO();
    const id = `${entityType}-${entityId}`;
    this.db.prepare(`
      INSERT INTO equipment_assignments (id, entity_type, entity_id, equipment_json, created_at, updated_at)
      VALUES (?,?,?,?,?,?) ON CONFLICT(entity_id) DO UPDATE SET equipment_json=excluded.equipment_json, updated_at=excluded.updated_at
    `).run(id, entityType, entityId, JSON.stringify(equipment || {}), now, now);
  }

  getEntityEquipment(entityType: 'sample'|'slide'|'frame'|'media', entityId: string): Record<string, any> | undefined {
    const row = this.db.prepare(
      'SELECT equipment_json FROM equipment_assignments WHERE entity_type=? AND entity_id=? LIMIT 1'
    ).get(entityType, entityId) as { equipment_json: string } | undefined;
    if (!row?.equipment_json) return undefined;
    try { return JSON.parse(row.equipment_json); } catch { return undefined; }
  }
}
