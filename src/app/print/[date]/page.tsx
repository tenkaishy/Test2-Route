"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import type { OptimizedResult, TruckRoute, Trip, TripStop } from "@/lib/types";

export default function PrintPage() {
  const params = useParams();
  const date = params.date as string;
  const [result, setResult] = useState<OptimizedResult | null>(null);

  useEffect(() => {
    const fetchPlan = async () => {
      const res = await fetch(`/api/plans?date=${date}`);
      const plan = await res.json();
      if (plan?.optimizedResult) {
        setResult(plan.optimizedResult);
      }
    };
    fetchPlan();
  }, [date]);

  if (!result) {
    return (
      <div className="p-8 text-center text-gray-500">
        Loading route data...
      </div>
    );
  }

  const displayDate = new Date(date + "T12:00:00").toLocaleDateString("en-CA", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="max-w-4xl mx-auto bg-white p-8 print:p-4">
      <style>{`
        @media print {
          nav, .no-print { display: none !important; }
          body { background: white !important; }
          main { padding: 0 !important; max-width: 100% !important; }
        }
      `}</style>

      <div className="flex justify-between items-start mb-6">
        <div>
          <h1 className="text-2xl font-bold">Dura-Pak Delivery Route Sheet</h1>
          <p className="text-gray-600">{displayDate}</p>
        </div>
        <button
          onClick={() => window.print()}
          className="no-print bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 text-sm"
        >
          Print
        </button>
      </div>

      {/* Summary */}
      <div className="border rounded-lg p-4 mb-6 bg-gray-50">
        <div className="grid grid-cols-4 gap-4 text-center text-sm">
          <div>
            <div className="font-bold text-lg">{result.trucks.length}</div>
            <div className="text-gray-600">Trucks</div>
          </div>
          <div>
            <div className="font-bold text-lg">{result.totalPallets}</div>
            <div className="text-gray-600">Total Pallets</div>
          </div>
          <div>
            <div className="font-bold text-lg">{(result.totalDistance / 1000).toFixed(1)} km</div>
            <div className="text-gray-600">Total Distance</div>
          </div>
          <div>
            <div className="font-bold text-lg">{Math.round(result.totalDuration / 60)} min</div>
            <div className="text-gray-600">Total Time</div>
          </div>
        </div>
      </div>

      {/* Warnings */}
      {result.warnings.length > 0 && (
        <div className="bg-yellow-50 border border-yellow-300 rounded-lg p-3 mb-6">
          <h3 className="font-semibold text-yellow-800 mb-1">Warnings</h3>
          {result.warnings.map((w, i) => (
            <div key={i} className="text-sm text-yellow-700">{w}</div>
          ))}
        </div>
      )}

      {/* Trucks */}
      {result.trucks.map((truck: TruckRoute) => (
        <div key={truck.truckNumber} className="mb-8 break-inside-avoid">
          <h2 className="text-xl font-bold text-blue-700 mb-2 border-b-2 border-blue-700 pb-1">
            Truck {truck.truckNumber} — {truck.totalPallets} pallets, {(truck.totalDistance / 1000).toFixed(1)} km
          </h2>

          {truck.trips.map((trip: Trip) => {
            const isOelTrip = trip.stops.some((s) => s.type === "oel_pickup");

            return (
              <div key={trip.tripNumber} className="mb-4">
                <div className="flex justify-between items-center mb-2">
                  <h3 className={`font-semibold ${isOelTrip ? "text-orange-700" : "text-gray-700"}`}>
                    {isOelTrip ? "📦 OEL Pickup Trip" : `Trip ${trip.tripNumber}`} ({trip.totalPallets} pallets)
                  </h3>
                  <a
                    href={trip.mapsLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="no-print text-xs text-blue-600 hover:underline"
                  >
                    Open in Google Maps
                  </a>
                </div>

                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="bg-gray-100">
                      <th className="border px-2 py-1 text-left w-8">#</th>
                      <th className="border px-2 py-1 text-left w-16">Time</th>
                      <th className="border px-2 py-1 text-left">Customer</th>
                      <th className="border px-2 py-1 text-left">Address</th>
                      <th className="border px-2 py-1 text-center w-16">Pallets</th>
                      <th className="border px-2 py-1 text-center w-24">Recv. Hours</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trip.stops.map((stop: TripStop, i: number) => (
                      <tr
                        key={i}
                        className={
                          stop.type === "oel_pickup"
                            ? "bg-orange-50"
                            : stop.isLate
                            ? "bg-red-50"
                            : stop.type === "return"
                            ? "bg-gray-50"
                            : ""
                        }
                      >
                        <td className="border px-2 py-1">{i + 1}</td>
                        <td className="border px-2 py-1 font-mono">
                          {stop.estimatedArrival}
                          {stop.isLate && " ⚠️"}
                        </td>
                        <td className="border px-2 py-1 font-medium">
                          {stop.type === "oel_pickup" && "📦 "}
                          {stop.type === "return"
                            ? "🏭 Return to Dura-Pak"
                            : stop.customerName}
                        </td>
                        <td className="border px-2 py-1 text-gray-600">{stop.address}</td>
                        <td className="border px-2 py-1 text-center">
                          {stop.type !== "return" ? stop.pallets : "-"}
                        </td>
                        <td className="border px-2 py-1 text-center text-gray-500">
                          {stop.recvOpen && stop.recvClose
                            ? `${stop.recvOpen}-${stop.recvClose}`
                            : "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          })}
        </div>
      ))}

      <div className="mt-8 pt-4 border-t text-center text-xs text-gray-400">
        Generated by Dura-Pak Delivery Planner — {new Date().toLocaleString("en-CA")}
      </div>
    </div>
  );
}
