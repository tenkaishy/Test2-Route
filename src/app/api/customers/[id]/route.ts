import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getDb();
  const customer = db.prepare("SELECT * FROM customers WHERE id = ?").get(id);

  if (!customer) {
    return NextResponse.json({ error: "Customer not found" }, { status: 404 });
  }

  return NextResponse.json(customer);
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getDb();
  const body = await request.json();
  const { name, address, lat, lng, recvOpen, recvClose } = body;

  const existing = db.prepare("SELECT * FROM customers WHERE id = ?").get(id);
  if (!existing) {
    return NextResponse.json({ error: "Customer not found" }, { status: 404 });
  }

  db.prepare(
    `UPDATE customers SET name = ?, address = ?, lat = ?, lng = ?, recvOpen = ?, recvClose = ?, updatedAt = datetime('now') WHERE id = ?`
  ).run(
    name ?? (existing as Record<string, unknown>).name,
    address ?? (existing as Record<string, unknown>).address,
    lat ?? (existing as Record<string, unknown>).lat,
    lng ?? (existing as Record<string, unknown>).lng,
    recvOpen ?? (existing as Record<string, unknown>).recvOpen,
    recvClose ?? (existing as Record<string, unknown>).recvClose,
    id
  );

  const updated = db.prepare("SELECT * FROM customers WHERE id = ?").get(id);
  return NextResponse.json(updated);
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getDb();

  const existing = db.prepare("SELECT * FROM customers WHERE id = ?").get(id);
  if (!existing) {
    return NextResponse.json({ error: "Customer not found" }, { status: 404 });
  }

  db.prepare("DELETE FROM customers WHERE id = ?").run(id);
  return NextResponse.json({ success: true });
}
