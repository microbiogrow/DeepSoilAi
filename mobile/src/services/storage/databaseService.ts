import * as SQLite from 'expo-sqlite';

const DB_NAME = 'deepsoil.db';

const schema = [
  `CREATE TABLE IF NOT EXISTS samples (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    collection_date TEXT NOT NULL,
    notes TEXT,
    sync_status TEXT NOT NULL DEFAULT 'pending'
  );`,
  `CREATE TABLE IF NOT EXISTS compost_piles (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    location TEXT NOT NULL,
    status TEXT NOT NULL,
    sync_status TEXT DEFAULT 'pending',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS temperature_readings (
    id TEXT PRIMARY KEY,
    pile_id TEXT NOT NULL,
    temperature_celsius REAL NOT NULL,
    recorded_at TEXT NOT NULL,
    sync_status TEXT DEFAULT 'pending',
    FOREIGN KEY (pile_id) REFERENCES compost_piles (id)
  );`,
  `CREATE TABLE IF NOT EXISTS sync_queue (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    table_name TEXT NOT NULL,
    record_id TEXT NOT NULL,
    operation TEXT NOT NULL, -- 'create', 'update', 'delete'
    payload TEXT NOT NULL, -- JSON string of the data
    created_at TEXT NOT NULL,
    attempts INTEGER DEFAULT 0
  );`
];

class DatabaseService {
  private db: SQLite.SQLiteDatabase;

  constructor() {
    this.db = SQLite.openDatabase(DB_NAME);
    this.initDb();
  }

  private initDb() {
    this.db.transaction(tx => {
      schema.forEach(query => {
        tx.executeSql(query);
      });
    }, (error) => {
      console.error('Failed to initialize database:', error);
    }, () => {
      console.log('Database initialized successfully.');
    });
  }

  public getDatabase(): SQLite.SQLiteDatabase {
    return this.db;
  }

  public async getSamples(): Promise<any[]> {
    return new Promise((resolve, reject) => {
      this.db.transaction(tx => {
        tx.executeSql(
          'SELECT * FROM samples',
          [],
          (_, { rows }) => resolve(rows._array),
          (_, error) => {
            reject(error);
            return false;
          }
        );
      });
    });
  }

  public async getCompostPiles(): Promise<any[]> {
    return new Promise((resolve, reject) => {
      this.db.transaction(tx => {
        tx.executeSql(
          'SELECT * FROM compost_piles',
          [],
          (_, { rows }) => resolve(rows._array),
          (_, error) => {
            reject(error);
            return false;
          }
        );
      });
    });
  }
}

export const databaseService = new DatabaseService();
export const db = databaseService.getDatabase(); 