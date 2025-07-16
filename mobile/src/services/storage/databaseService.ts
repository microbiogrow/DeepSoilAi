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
  private db: SQLite.SQLiteDatabase | null = null;

  private constructor() {} // Private constructor to enforce singleton pattern

  public static async getInstance(): Promise<DatabaseService> {
    const instance = new DatabaseService();
    await instance.initDb();
    return instance;
  }

  private async initDb(): Promise<void> {
    try {
      this.db = await SQLite.openDatabaseAsync(DB_NAME);
      // Join all schema creation statements into a single string
      const schemaCreationSql = schema.join('\n');
      // Execute the entire schema creation script
      await this.db.execAsync(schemaCreationSql);
      console.log('Database initialized successfully.');
    } catch (error) {
      console.error('Failed to initialize database:', error);
      throw error; // Re-throw to be handled by the caller
    }
  }

  public getDatabase(): SQLite.SQLiteDatabase {
    if (!this.db) {
      throw new Error("Database is not initialized. Call getInstance() first.");
    }
    return this.db;
  }

  public async getSamples(): Promise<any[]> {
    if (!this.db) {
      throw new Error("Database is not initialized.");
    }
    const rows = await this.db.getAllAsync('SELECT * FROM samples');
    return rows;
  }

  public async getCompostPiles(): Promise<any[]> {
    if (!this.db) {
      throw new Error("Database is not initialized.");
    }
    const rows = await this.db.getAllAsync('SELECT * FROM compost_piles');
    return rows;
  }
}

// Export a function to get the initialized instance
let databaseServiceInstance: DatabaseService | null = null;
export const getDatabaseService = async () => {
  if (!databaseServiceInstance) {
    databaseServiceInstance = await DatabaseService.getInstance();
  }
  return databaseServiceInstance;
};

// Note: Direct export of `db` is no longer feasible due to async initialization.
// Code that needs the db instance must call `getDatabaseService` first.
// Example:
// const dbService = await getDatabaseService();
// const db = dbService.getDatabase(); 