import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function POST(request: NextRequest) {
  const db = getDb();
  const { fromDate, toDate } = await request.json();

  if (!fromDate || !toDate) {
    return NextResponse.json({ error: "fromDate and toDate required" }, { status: 400 });
  }

  const source = db.prepare("SELECT * FROM plans WHERE date = ?").get(fromDate) as Record<string, unknown> | undefined;
  if (!source) {
    return NextResponse.json({ error: "Source plan not found" }, { status: 404 });
  }

  const existing = db.prepare("SELECT id FROM plans WHERE date = ?").get(toDate);

  if (existing) {
    db.prepare(
      `UPDATE plans SET departureTime = ?, status = 'planned', stops = ?, oelPickup = ?, optimizedResult = NULL, updatedAt = datetime('now') WHERE date = ?`
    ).run(source.departureTime, source.stops, source.oelPickup, toDate);
  } else {
    db.prepare(
      `INSERT INTO plans (date, departureTime, status, stops, oelPickup) VALUES (?, ?, 'planned', ?, ?)`
    ).run(toDate, source.departureTime, source.stops, source.oelPickup);
  }

  return NextResponse.json({ success: true });
}
