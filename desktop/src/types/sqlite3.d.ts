declare module 'sqlite3' {
  export class Database {
    constructor(path: string, callback?: (err: Error | null) => void);
    run(sql: string, params?: any, callback?: (err: Error | null) => void): this;
    get(sql: string, params?: any, callback?: (err: Error | null, row: any) => void): this;
    all(sql: string, params?: any, callback?: (err: Error | null, rows: any[]) => void): this;
    close(callback?: (err: Error | null) => void): void;
    serialize(callback: () => void): void;
    exec(sql: string, callback?: (err: Error | null) => void): this;
    changes: number;
  }
}
