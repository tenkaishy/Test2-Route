"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import type { Customer, PlanStop, OelPickup, OptimizedResult, TruckRoute, Trip, TripStop } from "@/lib/types";

export default function PlanPage() {
  const params = useParams();
  const router = useRouter();
  const date = params.date as string;

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState("");
  const [stops, setStops] = useState<PlanStop[]>([]);
  const [departureTime, setDepartureTime] = useState("07:00");
  const [oelPickup, setOelPickup] = useState<OelPickup | null>(null);
  const [optimizedResult, setOptimizedResult] = useState<OptimizedResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [optimizing, setOptimizing] = useState(false);
  const [status, setStatus] = useState("unplanned");

  const fetchCustomers = useCallback(async () => {
    const res = await fetch(`/api/customers${search ? `?search=${encodeURIComponent(search)}` : ""}`);
    setCustomers(await res.json());
  }, [search]);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  useEffect(() => {
    const fetchPlan = async () => {
      const res = await fetch(`/api/plans?date=${date}`);
      const plan = await res.json();
      if (plan) {
        setStops(plan.stops || []);
        setDepartureTime(plan.departureTime || "07:00");
        setOelPickup(plan.oelPickup || null);
        setOptimizedResult(plan.optimizedResult || null);
        setStatus(plan.status || "unplanned");
      }
    };
    fetchPlan();
  }, [date]);

  const addStop = (customer: Customer) => {
    if (stops.find((s) => s.customerId === customer.id)) return;
    setStops([
      ...stops,
      {
        customerId: customer.id,
        customerName: customer.name,
        address: customer.address,
        lat: customer.lat,
        lng: customer.lng,
        pallets: 1,
        recvOpen: customer.recvOpen,
        recvClose: customer.recvClose,
      },
    ]);
    setOptimizedResult(null);
  };

  const removeStop = (customerId: number) => {
    setStops(stops.filter((s) => s.customerId !== customerId));
    setOptimizedResult(null);
  };

  const updatePallets = (customerId: number, delta: number) => {
    setStops(
      stops.map((s) =>
        s.customerId === customerId
          ? { ...s, pallets: Math.max(1, s.pallets + delta) }
          : s
      )
    );
    setOptimizedResult(null);
  };

  const savePlan = async () => {
    setLoading(true);
    await fetch("/api/plans", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date, departureTime, stops, oelPickup }),
    });
    setStatus("planned");
    setLoading(false);
  };

  const optimizeRoute = async () => {
    setOptimizing(true);
    await savePlan();
    const res = await fetch("/api/optimize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date }),
    });
    const result = await res.json();
    setOptimizedResult(result);
    setStatus("optimized");
    setOptimizing(false);
  };

  const totalPallets = stops.reduce((s, st) => s + st.pallets, 0);
  const filteredCustomers = customers.filter(
    (c) => !stops.find((s) => s.customerId === c.id)
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-4">
          <button onClick={() => router.push("/")} className="text-blue-600 hover:underline">
            &larr; Calendar
          </button>
          <h1 className="text-2xl font-bold text-gray-900">
            Plan for {new Date(date + "T12:00:00").toLocaleDateString("en-CA", {
              weekday: "long",
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </h1>
          <span className={`px-3 py-1 rounded-full text-sm font-medium ${
            status === "optimized" ? "bg-green-200 text-green-800" :
            status === "planned" ? "bg-blue-200 text-blue-800" :
            "bg-gray-200 text-gray-600"
          }`}>
            {status}
          </span>
        </div>
        {optimizedResult && (
          <Link
            href={`/print/${date}`}
            className="bg-gray-700 text-white px-4 py-2 rounded-md hover:bg-gray-800 text-sm"
          >
            Print Route Sheet
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Customer Selection */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-lg shadow p-4">
            <h2 className="text-lg font-semibold mb-3">Add Customers</h2>
            <input
              type="text"
              placeholder="Search customers..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full border rounded-md px-3 py-2 mb-3 text-sm"
            />
            <div className="max-h-[400px] overflow-y-auto space-y-1">
              {filteredCustomers.map((c) => (
                <button
                  key={c.id}
                  onClick={() => addStop(c)}
                  className="w-full text-left px-3 py-2 rounded hover:bg-blue-50 border border-transparent hover:border-blue-200 text-sm"
                >
                  <div className="font-medium">{c.name}</div>
                  <div className="text-gray-500 text-xs">{c.address}</div>
                  <div className="text-gray-400 text-xs">
                    Hours: {c.recvOpen} - {c.recvClose}
                  </div>
                </button>
              ))}
              {filteredCustomers.length === 0 && (
                <p className="text-gray-400 text-sm text-center py-4">No customers found</p>
              )}
            </div>
          </div>
        </div>

        {/* Middle: Delivery Stops */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-lg shadow p-4">
            <div className="flex justify-between items-center mb-3">
              <h2 className="text-lg font-semibold">Delivery Stops ({stops.length})</h2>
              <span className="text-sm text-gray-500">Total: {totalPallets} pallets</span>
            </div>

            {/* Departure time */}
            <div className="flex items-center space-x-2 mb-3">
              <label className="text-sm font-medium text-gray-700">Departure:</label>
              <input
                type="time"
                value={departureTime}
                onChange={(e) => { setDepartureTime(e.target.value); setOptimizedResult(null); }}
                className="border rounded px-2 py-1 text-sm"
              />
            </div>

            {/* Stops list */}
            <div className="space-y-2 max-h-[300px] overflow-y-auto mb-4">
              {stops.map((stop) => (
                <div key={stop.customerId} className="border rounded-md p-3 flex justify-between items-center">
                  <div className="flex-1">
                    <div className="font-medium text-sm">{stop.customerName}</div>
                    <div className="text-xs text-gray-500">
                      {stop.recvOpen} - {stop.recvClose}
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => updatePallets(stop.customerId, -1)}
                      className="w-7 h-7 rounded bg-gray-200 hover:bg-gray-300 text-sm font-bold"
                    >
                      -
                    </button>
                    <span className="text-sm font-medium w-6 text-center">{stop.pallets}</span>
                    <button
                      onClick={() => updatePallets(stop.customerId, 1)}
                      className="w-7 h-7 rounded bg-gray-200 hover:bg-gray-300 text-sm font-bold"
                    >
                      +
                    </button>
                    <button
                      onClick={() => removeStop(stop.customerId)}
                      className="ml-2 text-red-500 hover:text-red-700 text-sm"
                    >
                      &times;
                    </button>
                  </div>
                </div>
              ))}
              {stops.length === 0 && (
                <p className="text-gray-400 text-sm text-center py-4">
                  Add customers from the left panel
                </p>
              )}
            </div>

            {/* OEL Pickup */}
            <div className="border-t pt-3">
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-medium text-gray-700">OEL Pickup</label>
                <button
                  onClick={() => setOelPickup(oelPickup ? null : { pallets: 1 })}
                  className={`text-sm px-3 py-1 rounded ${oelPickup ? "bg-red-100 text-red-700 hover:bg-red-200" : "bg-green-100 text-green-700 hover:bg-green-200"}`}
                >
                  {oelPickup ? "Remove" : "Add OEL Pickup"}
                </button>
              </div>
              {oelPickup && (
                <div className="flex items-center space-x-3 bg-orange-50 p-2 rounded">
                  <span className="text-lg">📦</span>
                  <span className="text-sm">Pallets:</span>
                  <button
                    onClick={() => setOelPickup({ ...oelPickup, pallets: Math.max(1, oelPickup.pallets - 1) })}
                    className="w-7 h-7 rounded bg-gray-200 hover:bg-gray-300 text-sm font-bold"
                  >
                    -
                  </button>
                  <span className="font-medium">{oelPickup.pallets}</span>
                  <button
                    onClick={() => setOelPickup({ ...oelPickup, pallets: Math.min(10, oelPickup.pallets + 1) })}
                    className="w-7 h-7 rounded bg-gray-200 hover:bg-gray-300 text-sm font-bold"
                  >
                    +
                  </button>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex space-x-2 mt-4">
              <button
                onClick={savePlan}
                disabled={loading || stops.length === 0}
                className="flex-1 bg-blue-600 text-white py-2 rounded-md hover:bg-blue-700 disabled:bg-gray-300 text-sm font-medium"
              >
                {loading ? "Saving..." : "Save Plan"}
              </button>
              <button
                onClick={optimizeRoute}
                disabled={optimizing || (stops.length === 0 && !oelPickup)}
                className="flex-1 bg-green-600 text-white py-2 rounded-md hover:bg-green-700 disabled:bg-gray-300 text-sm font-medium"
              >
                {optimizing ? "Optimizing..." : "Optimize Route"}
              </button>
            </div>
          </div>
        </div>

        {/* Right: Results */}
        <div className="lg:col-span-1">
          {optimizedResult ? (
            <OptimizedResults result={optimizedResult} date={date} />
          ) : (
            <div className="bg-white rounded-lg shadow p-4">
              <h2 className="text-lg font-semibold mb-3">Route Results</h2>
              <p className="text-gray-400 text-sm text-center py-8">
                Add stops and click &ldquo;Optimize Route&rdquo; to see results
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function OptimizedResults({ result, date }: { result: OptimizedResult; date: string }) {
  return (
    <div className="space-y-4">
      {/* Summary */}
      <div className="bg-white rounded-lg shadow p-4">
        <div className="flex justify-between items-center mb-2">
          <h2 className="text-lg font-semibold">Route Summary</h2>
          <Link
            href={`/print/${date}`}
            className="text-sm text-blue-600 hover:underline"
          >
            Print
          </Link>
        </div>
        <div className="grid grid-cols-3 gap-2 text-sm">
          <div className="text-center p-2 bg-blue-50 rounded">
            <div className="font-bold text-lg">{result.trucks.length}</div>
            <div className="text-gray-600">Trucks</div>
          </div>
          <div className="text-center p-2 bg-green-50 rounded">
            <div className="font-bold text-lg">{result.totalPallets}</div>
            <div className="text-gray-600">Pallets</div>
          </div>
          <div className="text-center p-2 bg-purple-50 rounded">
            <div className="font-bold text-lg">
              {(result.totalDistance / 1000).toFixed(1)} km
            </div>
            <div className="text-gray-600">Distance</div>
          </div>
        </div>
      </div>

      {/* Warnings */}
      {result.warnings.length > 0 && (
        <div className="bg-yellow-50 border border-yellow-300 rounded-lg p-3">
          {result.warnings.map((w, i) => (
            <div key={i} className="text-sm text-yellow-800">{w}</div>
          ))}
        </div>
      )}

      {/* Trucks */}
      {result.trucks.map((truck: TruckRoute) => (
        <TruckCard key={truck.truckNumber} truck={truck} />
      ))}
    </div>
  );
}

function TruckCard({ truck }: { truck: TruckRoute }) {
  return (
    <div className="bg-white rounded-lg shadow p-4">
      <h3 className="font-semibold text-blue-700 mb-2">
        Truck {truck.truckNumber} — {truck.totalPallets} pallets, {(truck.totalDistance / 1000).toFixed(1)} km
      </h3>
      {truck.trips.map((trip: Trip) => (
        <div key={trip.tripNumber} className="mb-3 last:mb-0">
          <div className="flex justify-between items-center mb-1">
            <span className="text-sm font-medium text-gray-700">
              Trip {trip.tripNumber} ({trip.totalPallets} pallets)
            </span>
            <a
              href={trip.mapsLink}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-blue-600 hover:underline"
            >
              Google Maps
            </a>
          </div>
          <div className="space-y-1">
            {trip.stops.map((stop: TripStop, i: number) => (
              <div
                key={i}
                className={`text-xs p-2 rounded flex justify-between items-center ${
                  stop.type === "oel_pickup"
                    ? "bg-orange-50 border border-orange-200"
                    : stop.type === "return"
                    ? "bg-gray-50"
                    : stop.isLate
                    ? "bg-red-50 border border-red-200"
                    : stop.isEarly
                    ? "bg-yellow-50 border border-yellow-200"
                    : "bg-gray-50"
                }`}
              >
                <div className="flex-1">
                  {stop.type === "oel_pickup" && <span className="mr-1">📦</span>}
                  {stop.type === "return" && <span className="mr-1">🏭</span>}
                  {stop.type === "delivery" && <span className="mr-1">📍</span>}
                  <span className="font-medium">
                    {stop.type === "return" ? "Return to Dura-Pak" : stop.customerName}
                  </span>
                  {stop.type === "delivery" && (
                    <span className="text-gray-500 ml-1">({stop.pallets} pal.)</span>
                  )}
                  {stop.type === "oel_pickup" && (
                    <span className="text-orange-600 ml-1">({stop.pallets} pal. pickup)</span>
                  )}
                </div>
                <div className="text-right">
                  <div className={`font-medium ${stop.isLate ? "text-red-600" : ""}`}>
                    {stop.estimatedArrival}
                  </div>
                  {stop.recvOpen && (
                    <div className="text-gray-400">
                      {stop.recvOpen}-{stop.recvClose}
                      {stop.isLate && " ⚠️"}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
