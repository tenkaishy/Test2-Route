import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(request: NextRequest) {
  const db = getDb();
  const date = request.nextUrl.searchParams.get("date");
  const weekOf = request.nextUrl.searchParams.get("weekOf");

  if (date) {
    const plan = db.prepare("SELECT * FROM plans WHERE date = ?").get(date);
    if (!plan) {
      return NextResponse.json(null);
    }
    const p = plan as Record<string, unknown>;
    return NextResponse.json({
      ...p,
      stops: JSON.parse(p.stops as string),
      oelPickup: p.oelPickup ? JSON.parse(p.oelPickup as string) : null,
      optimizedResult: p.optimizedResult ? JSON.parse(p.optimizedResult as string) : null,
    });
  }

  if (weekOf) {
    // Get plans for the week (Mon-Fri)
    const startDate = new Date(weekOf);
    const day = startDate.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    startDate.setDate(startDate.getDate() + diff);

    const dates: string[] = [];
    for (let i = 0; i < 5; i++) {
      const d = new Date(startDate);
      d.setDate(d.getDate() + i);
      dates.push(d.toISOString().split("T")[0]);
    }

    const plans = dates.map((d) => {
      const plan = db.prepare("SELECT * FROM plans WHERE date = ?").get(d);
      if (!plan) {
        return { date: d, status: "unplanned", stops: [], oelPickup: null, optimizedResult: null };
      }
      const p = plan as Record<string, unknown>;
      return {
        ...p,
        stops: JSON.parse(p.stops as string),
        oelPickup: p.oelPickup ? JSON.parse(p.oelPickup as string) : null,
        optimizedResult: p.optimizedResult ? JSON.parse(p.optimizedResult as string) : null,
      };
    });

    return NextResponse.json(plans);
  }

  const plans = db.prepare("SELECT * FROM plans ORDER BY date DESC LIMIT 50").all();
  return NextResponse.json(
    (plans as Record<string, unknown>[]).map((p) => ({
      ...p,
      stops: JSON.parse(p.stops as string),
      oelPickup: p.oelPickup ? JSON.parse(p.oelPickup as string) : null,
      optimizedResult: p.optimizedResult ? JSON.parse(p.optimizedResult as string) : null,
    }))
  );
}

export async function POST(request: NextRequest) {
  const db = getDb();
  const body = await request.json();
  const { date, departureTime, stops, oelPickup } = body;

  if (!date) {
    return NextResponse.json({ error: "Date is required" }, { status: 400 });
  }

  const existing = db.prepare("SELECT id FROM plans WHERE date = ?").get(date);

  if (existing) {
    db.prepare(
      `UPDATE plans SET departureTime = ?, status = ?, stops = ?, oelPickup = ?, updatedAt = datetime('now') WHERE date = ?`
    ).run(
      departureTime || "07:00",
      "planned",
      JSON.stringify(stops || []),
      oelPickup ? JSON.stringify(oelPickup) : null,
      date
    );
  } else {
    db.prepare(
      `INSERT INTO plans (date, departureTime, status, stops, oelPickup) VALUES (?, ?, ?, ?, ?)`
    ).run(
      date,
      departureTime || "07:00",
      "planned",
      JSON.stringify(stops || []),
      oelPickup ? JSON.stringify(oelPickup) : null
    );
  }

  const plan = db.prepare("SELECT * FROM plans WHERE date = ?").get(date) as Record<string, unknown>;
  return NextResponse.json({
    ...plan,
    stops: JSON.parse(plan.stops as string),
    oelPickup: plan.oelPickup ? JSON.parse(plan.oelPickup as string) : null,
    optimizedResult: plan.optimizedResult ? JSON.parse(plan.optimizedResult as string) : null,
  });
}
