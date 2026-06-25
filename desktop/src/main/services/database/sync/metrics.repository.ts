import Database from 'better-sqlite3';
import { SyncMetrics, MetricsTrendEntry } from '../types';

export class MetricsRepository {
  constructor(private db: Database.Database) {}

  private get(key: string): string | undefined {
    const row = this.db.prepare('SELECT value FROM sync_state WHERE key = ?').get(key) as { value: string } | undefined;
    return row?.value;
  }

  private set(key: string, value: string): void {
    this.db.prepare(
      'INSERT INTO sync_state (key, value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value'
    ).run(key, value);
  }

  increment(name: string, delta = 1): void {
    const key = `metrics_${name}`;
    const current = parseInt(this.get(key) || '0', 10) || 0;
    this.set(key, String(current + delta));
  }

  setLastOutboxRun(tsIso?: string): void {
    this.set('metrics_last_outbox_run', tsIso || new Date().toISOString());
  }

  getSyncMetrics(): SyncMetrics {
    const getNum = (k: string) => parseInt(this.get(k) || '0', 10) || 0;
    return {
      attempts: getNum('metrics_attempts'), successes: getNum('metrics_successes'),
      conflicts: getNum('metrics_conflicts'), errors: getNum('metrics_errors'),
      auth_errors: getNum('metrics_auth_errors'),
      last_outbox_run: this.get('metrics_last_outbox_run') || null
    };
  }

  appendTrend(entry: { ts: string; batch_size: number; status: string; attempts: number; successes: number; conflicts: number; errors: number; auth_errors: number }): void {
    const raw = this.get('metrics_history');
    let arr: any[] = [];
    try { arr = raw ? JSON.parse(raw) : []; } catch { arr = []; }
    arr.push(entry);
    if (arr.length > 100) arr = arr.slice(arr.length - 100);
    this.set('metrics_history', JSON.stringify(arr));
  }

  getTrend(limit = 30): MetricsTrendEntry[] {
    const raw = this.get('metrics_history');
    let arr: any[] = [];
    try { arr = raw ? JSON.parse(raw) : []; } catch { arr = []; }
    return arr.slice(Math.max(0, arr.length - limit));
  }
}
