import Database from 'better-sqlite3';
import { Analysis } from './types';
import { nowISO } from './utils';

export class AnalysisRepository {
  constructor(private db: Database.Database) {}

  create(data: Omit<Analysis, 'created_at' | 'updated_at'>): Analysis {
    const now = nowISO();
    this.db.prepare(`
      INSERT INTO analysis (id, frame_id, analysis_type, results, confidence_score, status, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?)
    `).run(data.id, data.frame_id, data.analysis_type, data.results,
           data.confidence_score, data.status, now, now);
    return { ...data, created_at: now, updated_at: now };
  }

  getByFrameId(frameId: string): Analysis[] {
    return this.db.prepare('SELECT * FROM analysis WHERE frame_id = ? ORDER BY created_at DESC')
      .all(frameId) as Analysis[];
  }
}
