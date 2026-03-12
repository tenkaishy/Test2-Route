import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(request: NextRequest) {
  const db = getDb();
  const search = request.nextUrl.searchParams.get("search");

  let customers;
  if (search) {
    customers = db
      .prepare("SELECT * FROM customers WHERE name LIKE ? OR address LIKE ? ORDER BY name")
      .all(`%${search}%`, `%${search}%`);
  } else {
    customers = db.prepare("SELECT * FROM customers ORDER BY name").all();
  }

  return NextResponse.json(customers);
}

export async function POST(request: NextRequest) {
  const db = getDb();
  const body = await request.json();
  const { name, address, lat, lng, recvOpen, recvClose } = body;

  if (!name || !address || lat == null || lng == null) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  const result = db
    .prepare(
      "INSERT INTO customers (name, address, lat, lng, recvOpen, recvClose) VALUES (?, ?, ?, ?, ?, ?)"
    )
    .run(name, address, lat, lng, recvOpen || "08:00", recvClose || "17:00");

  const customer = db.prepare("SELECT * FROM customers WHERE id = ?").get(result.lastInsertRowid);
  return NextResponse.json(customer, { status: 201 });
}
