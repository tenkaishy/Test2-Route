"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";

interface PlanSummary {
  date: string;
  status: string;
  stops: { pallets: number }[];
  oelPickup: { pallets: number } | null;
  optimizedResult: { trucks: { trips: unknown[] }[] } | null;
}

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri"];

function getMonday(d: Date): Date {
  const date = new Date(d);
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diff);
  date.setHours(0, 0, 0, 0);
  return date;
}

function formatDate(d: Date): string {
  return d.toISOString().split("T")[0];
}

function getStatusColor(status: string, isPast: boolean): string {
  if (isPast) return "bg-gray-300 text-gray-600";
  switch (status) {
    case "optimized":
      return "bg-green-100 border-green-500 text-green-800";
    case "planned":
      return "bg-blue-100 border-blue-500 text-blue-800";
    default:
      return "bg-gray-100 border-gray-300 text-gray-500";
  }
}

export default function CalendarPage() {
  const [currentWeek, setCurrentWeek] = useState<Date>(getMonday(new Date()));
  const [plans, setPlans] = useState<PlanSummary[]>([]);
  const [copyFrom, setCopyFrom] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"week" | "month">("week");

  const fetchPlans = useCallback(async () => {
    const res = await fetch(`/api/plans?weekOf=${formatDate(currentWeek)}`);
    const data = await res.json();
    setPlans(data);
  }, [currentWeek]);

  useEffect(() => {
    fetchPlans();
  }, [fetchPlans]);

  const navigateWeek = (dir: number) => {
    const newWeek = new Date(currentWeek);
    newWeek.setDate(newWeek.getDate() + dir * 7);
    setCurrentWeek(newWeek);
  };

  const handleCopy = async (toDate: string) => {
    if (!copyFrom) return;
    await fetch("/api/plans/copy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fromDate: copyFrom, toDate }),
    });
    setCopyFrom(null);
    fetchPlans();
  };

  const today = formatDate(new Date());
  const weekDates: Date[] = [];
  for (let i = 0; i < 5; i++) {
    const d = new Date(currentWeek);
    d.setDate(d.getDate() + i);
    weekDates.push(d);
  }

  // Month view
  const getMonthDays = (): Date[][] => {
    const month = currentWeek.getMonth();
    const year = currentWeek.getFullYear();
    const firstDay = new Date(year, month, 1);
    const startDay = getMonday(firstDay);
    const weeks: Date[][] = [];

    let current = new Date(startDay);
    for (let w = 0; w < 6; w++) {
      const week: Date[] = [];
      for (let d = 0; d < 5; d++) {
        week.push(new Date(current));
        current.setDate(current.getDate() + 1);
      }
      current.setDate(current.getDate() + 2); // skip weekends
      if (week[0].getMonth() > month && w > 0) break;
      weeks.push(week);
    }
    return weeks;
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Delivery Calendar</h1>
        <div className="flex items-center space-x-4">
          <div className="flex space-x-1 bg-gray-200 rounded-lg p-1">
            <button
              onClick={() => setViewMode("week")}
              className={`px-3 py-1 rounded-md text-sm font-medium ${viewMode === "week" ? "bg-white shadow" : "text-gray-600"}`}
            >
              Week
            </button>
            <button
              onClick={() => setViewMode("month")}
              className={`px-3 py-1 rounded-md text-sm font-medium ${viewMode === "month" ? "bg-white shadow" : "text-gray-600"}`}
            >
              Month
            </button>
          </div>
          <button
            onClick={() => navigateWeek(-1)}
            className="px-3 py-2 bg-gray-200 rounded-md hover:bg-gray-300"
          >
            &larr; Previous
          </button>
          <span className="text-lg font-medium">
            {currentWeek.toLocaleDateString("en-CA", { month: "long", year: "numeric" })}
          </span>
          <button
            onClick={() => navigateWeek(1)}
            className="px-3 py-2 bg-gray-200 rounded-md hover:bg-gray-300"
          >
            Next &rarr;
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex space-x-4 mb-4 text-sm">
        <span className="flex items-center">
          <span className="w-3 h-3 rounded bg-gray-300 inline-block mr-1"></span> Unplanned
        </span>
        <span className="flex items-center">
          <span className="w-3 h-3 rounded bg-blue-400 inline-block mr-1"></span> Planned
        </span>
        <span className="flex items-center">
          <span className="w-3 h-3 rounded bg-green-400 inline-block mr-1"></span> Optimized
        </span>
        <span className="flex items-center">
          <span className="w-3 h-3 rounded bg-gray-500 inline-block mr-1"></span> Past
        </span>
      </div>

      {copyFrom && (
        <div className="mb-4 p-3 bg-yellow-100 border border-yellow-400 rounded-md">
          Copying from <strong>{copyFrom}</strong> — Click a day to paste, or{" "}
          <button onClick={() => setCopyFrom(null)} className="text-red-600 underline">cancel</button>
        </div>
      )}

      {viewMode === "week" ? (
        <div className="grid grid-cols-5 gap-4">
          {weekDates.map((date, i) => {
            const dateStr = formatDate(date);
            const plan = plans.find((p) => p.date === dateStr);
            const isPast = dateStr < today;
            const status = plan?.status || "unplanned";
            const totalPallets = plan?.stops?.reduce((s, st) => s + st.pallets, 0) || 0;
            const numStops = plan?.stops?.length || 0;
            const hasOel = !!plan?.oelPickup;
            const numTrucks = plan?.optimizedResult?.trucks?.length || 0;

            return (
              <div
                key={dateStr}
                className={`border-2 rounded-lg p-4 min-h-[200px] transition-all ${getStatusColor(status, isPast)} ${dateStr === today ? "ring-2 ring-blue-500" : ""}`}
              >
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <div className="font-bold text-lg">{DAY_NAMES[i]}</div>
                    <div className="text-sm">{date.toLocaleDateString("en-CA", { month: "short", day: "numeric" })}</div>
                  </div>
                  <span className={`text-xs px-2 py-1 rounded-full ${status === "optimized" ? "bg-green-200" : status === "planned" ? "bg-blue-200" : "bg-gray-200"}`}>
                    {status}
                  </span>
                </div>

                {numStops > 0 && (
                  <div className="space-y-1 text-sm mb-3">
                    <div>Stops: {numStops}</div>
                    <div>Pallets: {totalPallets}</div>
                    {numTrucks > 0 && <div>Trucks: {numTrucks}</div>}
                    {hasOel && <div>OEL Pickup</div>}
                  </div>
                )}

                <div className="flex flex-col space-y-2 mt-auto">
                  <Link
                    href={`/plan/${dateStr}`}
                    className="text-center bg-white text-blue-700 px-3 py-1.5 rounded border border-blue-300 hover:bg-blue-50 text-sm font-medium"
                  >
                    {status === "unplanned" ? "Plan Day" : "View / Edit"}
                  </Link>
                  {status !== "unplanned" && (
                    <button
                      onClick={() => setCopyFrom(dateStr)}
                      className="text-center text-xs text-gray-600 hover:text-blue-600"
                    >
                      Copy this day
                    </button>
                  )}
                  {copyFrom && copyFrom !== dateStr && (
                    <button
                      onClick={() => handleCopy(dateStr)}
                      className="text-center bg-yellow-200 text-yellow-800 px-3 py-1 rounded text-xs font-medium hover:bg-yellow-300"
                    >
                      Paste here
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Month view */
        <div>
          <div className="grid grid-cols-5 gap-1 mb-1">
            {DAY_NAMES.map((d) => (
              <div key={d} className="text-center text-sm font-medium text-gray-500 py-1">{d}</div>
            ))}
          </div>
          {getMonthDays().map((week, wi) => (
            <div key={wi} className="grid grid-cols-5 gap-1 mb-1">
              {week.map((date) => {
                const dateStr = formatDate(date);
                const plan = plans.find((p) => p.date === dateStr);
                const isPast = dateStr < today;
                const status = plan?.status || "unplanned";
                const isCurrentMonth = date.getMonth() === currentWeek.getMonth();

                return (
                  <Link
                    key={dateStr}
                    href={`/plan/${dateStr}`}
                    className={`border rounded p-2 text-center text-sm min-h-[60px] ${getStatusColor(status, isPast)} ${!isCurrentMonth ? "opacity-40" : ""} ${dateStr === today ? "ring-2 ring-blue-500" : ""} hover:opacity-80`}
                  >
                    <div className="font-medium">{date.getDate()}</div>
                    {plan && (plan.stops?.length || 0) > 0 && (
                      <div className="text-xs mt-1">{plan.stops.length} stops</div>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
