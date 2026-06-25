// Connection management for the desktop SQLite database.
// Switched from sqlite3 (async callbacks) to better-sqlite3 (synchronous).

import Database from 'better-sqlite3';
import * as path from 'path';
import * as fs from 'fs';
import { applySchema } from './schema';
import { runMigrations } from './migrations';

export function connect(dbPath: string): Database.Database {
  // Ensure parent directory exists
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new Database(dbPath);

  // Performance pragmas
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');

  console.log('Database connected:', dbPath);

  applySchema(db);
  runMigrations(db);

  return db;
}

export function disconnect(db: Database.Database): void {
  db.close();
}
