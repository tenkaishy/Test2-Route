import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET() {
  const db = getDb();
  const rows = db.prepare("SELECT key, value FROM settings").all() as { key: string; value: string }[];
  const settings: Record<string, string> = {};
  rows.forEach((r) => (settings[r.key] = r.value));
  return NextResponse.json(settings);
}

export async function PUT(request: NextRequest) {
  const db = getDb();
  const body = await request.json();

  const stmt = db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)");
  const transaction = db.transaction(() => {
    for (const [key, value] of Object.entries(body)) {
      stmt.run(key, String(value));
    }
  });
  transaction();

  return NextResponse.json({ success: true });
}
