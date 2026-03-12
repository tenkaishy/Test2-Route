import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { optimizeRoutes } from "@/lib/optimizer";
import { Settings } from "@/lib/types";

export async function POST(request: NextRequest) {
  const db = getDb();
  const { date } = await request.json();

  if (!date) {
    return NextResponse.json({ error: "Date is required" }, { status: 400 });
  }

  const plan = db.prepare("SELECT * FROM plans WHERE date = ?").get(date) as Record<string, unknown> | undefined;
  if (!plan) {
    return NextResponse.json({ error: "Plan not found" }, { status: 404 });
  }

  const stops = JSON.parse(plan.stops as string);
  const oelPickup = plan.oelPickup ? JSON.parse(plan.oelPickup as string) : null;

  // Get settings
  const settingsRows = db.prepare("SELECT key, value FROM settings").all() as { key: string; value: string }[];
  const settingsMap: Record<string, string> = {};
  settingsRows.forEach((r) => (settingsMap[r.key] = r.value));

  const settings: Settings = {
    averageSpeedKmh: parseInt(settingsMap.averageSpeedKmh) || 30,
    stopTimeMinutes: parseInt(settingsMap.stopTimeMinutes) || 15,
    oelPickupTimeMinutes: parseInt(settingsMap.oelPickupTimeMinutes) || 30,
    reloadTimeMinutes: parseInt(settingsMap.reloadTimeMinutes) || 20,
    palletCapacity: parseInt(settingsMap.palletCapacity) || 10,
  };

  const apiKey = process.env.GOOGLE_MAPS_API_KEY || "";

  const result = await optimizeRoutes(
    stops,
    oelPickup,
    plan.departureTime as string,
    settings,
    apiKey
  );

  // Save result
  db.prepare(
    `UPDATE plans SET status = 'optimized', optimizedResult = ?, updatedAt = datetime('now') WHERE date = ?`
  ).run(JSON.stringify(result), date);

  return NextResponse.json(result);
}
