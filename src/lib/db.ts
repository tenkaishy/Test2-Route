import Database from "better-sqlite3";
import path from "path";

const DB_PATH = path.join(process.cwd(), "delivery.db");

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma("journal_mode = WAL");
    db.pragma("foreign_keys = ON");
    initializeDb(db);
  }
  return db;
}

function initializeDb(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      address TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      recvOpen TEXT NOT NULL DEFAULT '08:00',
      recvClose TEXT NOT NULL DEFAULT '17:00',
      createdAt TEXT DEFAULT (datetime('now')),
      updatedAt TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL UNIQUE,
      departureTime TEXT NOT NULL DEFAULT '07:00',
      status TEXT NOT NULL DEFAULT 'planned',
      stops TEXT NOT NULL DEFAULT '[]',
      oelPickup TEXT DEFAULT NULL,
      optimizedResult TEXT DEFAULT NULL,
      createdAt TEXT DEFAULT (datetime('now')),
      updatedAt TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  // Insert default settings if not present
  const defaults: Record<string, string> = {
    averageSpeedKmh: "30",
    stopTimeMinutes: "15",
    oelPickupTimeMinutes: "30",
    reloadTimeMinutes: "20",
    palletCapacity: "10",
  };

  const insertSetting = db.prepare(
    "INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)"
  );
  for (const [key, value] of Object.entries(defaults)) {
    insertSetting.run(key, value);
  }
}
