import {
  PlanStop,
  OelPickup,
  OptimizedResult,
  TruckRoute,
  Trip,
  TripStop,
  Settings,
  DURAPAK,
  OEL,
} from "./types";

interface DistanceEntry {
  distance: number; // meters
  duration: number; // seconds
}

type DistanceMatrix = Map<string, DistanceEntry>;

function locKey(lat: number, lng: number): string {
  return `${lat.toFixed(6)},${lng.toFixed(6)}`;
}

function matrixKey(from: string, to: string): string {
  return `${from}|${to}`;
}

function haversineDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.floor(minutes % 60);
  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
}

async function fetchDistanceMatrix(
  origins: { lat: number; lng: number }[],
  destinations: { lat: number; lng: number }[],
  apiKey: string
): Promise<DistanceMatrix> {
  const matrix: DistanceMatrix = new Map();

  if (!apiKey) {
    // Fallback: use haversine with average speed
    for (const o of origins) {
      for (const d of destinations) {
        const dist = haversineDistance(o.lat, o.lng, d.lat, d.lng);
        const key = matrixKey(locKey(o.lat, o.lng), locKey(d.lat, d.lng));
        matrix.set(key, {
          distance: dist * 1000 * 1.3,
          duration: ((dist * 1.3) / 30) * 3600,
        });
      }
    }
    return matrix;
  }

  // Batch requests (max 25 origins or 25 destinations per request)
  const batchSize = 25;
  for (let i = 0; i < origins.length; i += batchSize) {
    const originBatch = origins.slice(i, i + batchSize);
    for (let j = 0; j < destinations.length; j += batchSize) {
      const destBatch = destinations.slice(j, j + batchSize);

      const originsParam = originBatch
        .map((o) => `${o.lat},${o.lng}`)
        .join("|");
      const destsParam = destBatch.map((d) => `${d.lat},${d.lng}`).join("|");

      const url = `https://maps.googleapis.com/maps/api/distancematrix/json?origins=${originsParam}&destinations=${destsParam}&key=${apiKey}&units=metric`;

      try {
        const response = await fetch(url);
        const data = await response.json();

        if (data.status === "OK") {
          for (let oi = 0; oi < originBatch.length; oi++) {
            for (let di = 0; di < destBatch.length; di++) {
              const element = data.rows[oi]?.elements[di];
              const o = originBatch[oi];
              const d = destBatch[di];
              const key = matrixKey(locKey(o.lat, o.lng), locKey(d.lat, d.lng));

              if (element?.status === "OK") {
                matrix.set(key, {
                  distance: element.distance.value,
                  duration: element.duration.value,
                });
              } else {
                const dist = haversineDistance(o.lat, o.lng, d.lat, d.lng);
                matrix.set(key, {
                  distance: dist * 1000 * 1.3,
                  duration: ((dist * 1.3) / 30) * 3600,
                });
              }
            }
          }
        }
      } catch {
        // Fallback for this batch
        for (const o of originBatch) {
          for (const d of destBatch) {
            const dist = haversineDistance(o.lat, o.lng, d.lat, d.lng);
            const key = matrixKey(locKey(o.lat, o.lng), locKey(d.lat, d.lng));
            matrix.set(key, {
              distance: dist * 1000 * 1.3,
              duration: ((dist * 1.3) / 30) * 3600,
            });
          }
        }
      }
    }
  }

  return matrix;
}

function getDistance(
  matrix: DistanceMatrix,
  from: { lat: number; lng: number },
  to: { lat: number; lng: number }
): DistanceEntry {
  const key = matrixKey(locKey(from.lat, from.lng), locKey(to.lat, to.lng));
  return (
    matrix.get(key) || {
      distance:
        haversineDistance(from.lat, from.lng, to.lat, to.lng) * 1000 * 1.3,
      duration:
        ((haversineDistance(from.lat, from.lng, to.lat, to.lng) * 1.3) / 30) *
        3600,
    }
  );
}

function clusterStopsByProximity(
  stops: PlanStop[],
  numTrucks: number
): PlanStop[][] {
  if (stops.length === 0) return [[], []];
  if (numTrucks === 1) return [stops];

  // K-means clustering by geographic proximity
  const clusters: PlanStop[][] = Array.from(
    { length: numTrucks },
    () => []
  );

  if (stops.length <= numTrucks) {
    stops.forEach((s, i) => clusters[i % numTrucks].push(s));
    return clusters;
  }

  // Initialize centroids using stops spread across lng range (Montreal east-west split)
  const sorted = [...stops].sort((a, b) => a.lng - b.lng);
  const centroids = Array.from({ length: numTrucks }, (_, i) => {
    const idx = Math.floor((i * (sorted.length - 1)) / (numTrucks - 1));
    return { lat: sorted[idx].lat, lng: sorted[idx].lng };
  });

  // K-means iterations
  for (let iter = 0; iter < 20; iter++) {
    clusters.forEach((c) => (c.length = 0));

    for (const stop of stops) {
      let minDist = Infinity;
      let bestCluster = 0;
      for (let c = 0; c < numTrucks; c++) {
        const d = haversineDistance(
          stop.lat,
          stop.lng,
          centroids[c].lat,
          centroids[c].lng
        );
        if (d < minDist) {
          minDist = d;
          bestCluster = c;
        }
      }
      clusters[bestCluster].push(stop);
    }

    // Update centroids
    for (let c = 0; c < numTrucks; c++) {
      if (clusters[c].length > 0) {
        centroids[c].lat =
          clusters[c].reduce((s, p) => s + p.lat, 0) / clusters[c].length;
        centroids[c].lng =
          clusters[c].reduce((s, p) => s + p.lng, 0) / clusters[c].length;
      }
    }
  }

  // Remove empty clusters
  return clusters.filter((c) => c.length > 0);
}

function optimizeStopOrder(
  stops: PlanStop[],
  matrix: DistanceMatrix,
  startTime: number,
  settings: Settings
): PlanStop[] {
  if (stops.length <= 2) return stops;

  // Sort initial order: prioritize early closing times
  let order = [...stops].sort((a, b) => {
    const aClose = timeToMinutes(a.recvClose);
    const bClose = timeToMinutes(b.recvClose);
    return aClose - bClose;
  });

  // 2-opt improvement
  const costFn = (route: PlanStop[]): number => {
    let cost = 0;
    let currentTime = startTime;
    let prev = DURAPAK;

    for (const stop of route) {
      const entry = getDistance(matrix, prev, { lat: stop.lat, lng: stop.lng });
      const travelMinutes = entry.duration / 60;
      currentTime += travelMinutes;

      const arrivalTime = currentTime;
      const closeTime = timeToMinutes(stop.recvClose);
      const openTime = timeToMinutes(stop.recvOpen);

      // Penalties
      if (arrivalTime > closeTime) {
        cost += (arrivalTime - closeTime) * 50; // severe late penalty
      } else if (arrivalTime < openTime) {
        cost += (openTime - arrivalTime) * 2; // mild early penalty
      }

      cost += entry.distance / 1000; // distance cost in km
      currentTime += settings.stopTimeMinutes;
      prev = { lat: stop.lat, lng: stop.lng, name: stop.customerName, address: stop.address };
    }

    return cost;
  };

  let bestCost = costFn(order);
  let improved = true;

  while (improved) {
    improved = false;
    for (let i = 0; i < order.length - 1; i++) {
      for (let j = i + 1; j < order.length; j++) {
        // 2-opt swap
        const newOrder = [
          ...order.slice(0, i),
          ...order.slice(i, j + 1).reverse(),
          ...order.slice(j + 1),
        ];
        const newCost = costFn(newOrder);
        if (newCost < bestCost) {
          order = newOrder;
          bestCost = newCost;
          improved = true;
        }
      }
    }
  }

  // Or-opt: try moving single stops
  improved = true;
  while (improved) {
    improved = false;
    for (let i = 0; i < order.length; i++) {
      for (let j = 0; j < order.length; j++) {
        if (j === i || j === i - 1) continue;
        const newOrder = [...order];
        const [removed] = newOrder.splice(i, 1);
        const insertIdx = j > i ? j : j;
        newOrder.splice(insertIdx, 0, removed);
        const newCost = costFn(newOrder);
        if (newCost < bestCost) {
          order = newOrder;
          bestCost = newCost;
          improved = true;
          break;
        }
      }
      if (improved) break;
    }
  }

  return order;
}

function buildTrips(
  stops: PlanStop[],
  matrix: DistanceMatrix,
  startTime: number,
  settings: Settings
): Trip[] {
  const trips: Trip[] = [];
  let remaining = [...stops];
  let currentTime = startTime;

  while (remaining.length > 0) {
    const tripStops: TripStop[] = [];
    let palletsLoaded = 0;
    let tripDistance = 0;
    let tripStartTime = currentTime;
    let prev = DURAPAK;
    const tripNumber = trips.length + 1;

    // Load pallets for this trip
    const thisTrip: PlanStop[] = [];
    const leftover: PlanStop[] = [];

    for (const stop of remaining) {
      if (palletsLoaded + stop.pallets <= settings.palletCapacity) {
        thisTrip.push(stop);
        palletsLoaded += stop.pallets;
      } else {
        leftover.push(stop);
      }
    }

    if (thisTrip.length === 0 && leftover.length > 0) {
      // Single customer exceeds capacity - take what we can
      thisTrip.push(leftover.shift()!);
      palletsLoaded = thisTrip[0].pallets;
    }

    // Optimize order within this trip
    const optimized = optimizeStopOrder(thisTrip, matrix, currentTime, settings);

    for (const stop of optimized) {
      const entry = getDistance(matrix, prev, { lat: stop.lat, lng: stop.lng });
      const travelMinutes = entry.duration / 60;
      currentTime += travelMinutes;
      tripDistance += entry.distance;

      const arrivalTime = currentTime;
      const closeMinutes = timeToMinutes(stop.recvClose);
      const openMinutes = timeToMinutes(stop.recvOpen);

      tripStops.push({
        type: "delivery",
        customerId: stop.customerId,
        customerName: stop.customerName,
        address: stop.address,
        lat: stop.lat,
        lng: stop.lng,
        pallets: stop.pallets,
        estimatedArrival: minutesToTime(arrivalTime),
        estimatedDeparture: minutesToTime(arrivalTime + settings.stopTimeMinutes),
        recvOpen: stop.recvOpen,
        recvClose: stop.recvClose,
        isLate: arrivalTime > closeMinutes,
        isEarly: arrivalTime < openMinutes,
        distanceFromPrev: entry.distance,
        durationFromPrev: entry.duration,
      });

      currentTime += settings.stopTimeMinutes;
      prev = { lat: stop.lat, lng: stop.lng, name: stop.customerName, address: stop.address };
    }

    // Return to Dura-Pak
    const returnEntry = getDistance(matrix, prev, DURAPAK);
    currentTime += returnEntry.duration / 60;
    tripDistance += returnEntry.distance;

    tripStops.push({
      type: "return",
      address: DURAPAK.address,
      lat: DURAPAK.lat,
      lng: DURAPAK.lng,
      pallets: 0,
      estimatedArrival: minutesToTime(currentTime),
      estimatedDeparture: minutesToTime(currentTime),
    });

    // Build Google Maps link
    const waypoints = optimized
      .map((s) => `${s.lat},${s.lng}`)
      .join("|");
    const mapsLink = `https://www.google.com/maps/dir/?api=1&origin=${DURAPAK.lat},${DURAPAK.lng}&destination=${DURAPAK.lat},${DURAPAK.lng}&waypoints=${waypoints}&travelmode=driving`;

    trips.push({
      tripNumber,
      stops: tripStops,
      totalPallets: palletsLoaded,
      totalDistance: tripDistance,
      totalDuration: (currentTime - tripStartTime) * 60,
      mapsLink,
    });

    // Reload time if more stops
    remaining = leftover;
    if (remaining.length > 0) {
      currentTime += settings.reloadTimeMinutes;
    }
  }

  return trips;
}

function insertOelTrip(
  trucks: TruckRoute[],
  oelPickup: OelPickup,
  matrix: DistanceMatrix,
  settings: Settings
): void {
  // Find the truck whose last delivery stop is closest to OEL
  let bestTruckIdx = 0;
  let bestTripIdx = 0;
  let minDistToOel = Infinity;

  for (let t = 0; t < trucks.length; t++) {
    for (let tr = 0; tr < trucks[t].trips.length; tr++) {
      const trip = trucks[t].trips[tr];
      const deliveryStops = trip.stops.filter((s) => s.type === "delivery");
      if (deliveryStops.length === 0) continue;
      const lastStop = deliveryStops[deliveryStops.length - 1];
      const dist = haversineDistance(lastStop.lat, lastStop.lng, OEL.lat, OEL.lng);
      if (dist < minDistToOel) {
        minDistToOel = dist;
        bestTruckIdx = t;
        bestTripIdx = tr;
      }
    }
  }

  const truck = trucks[bestTruckIdx];
  const afterTrip = truck.trips[bestTripIdx];

  // Calculate start time: after the truck returns from the chosen trip
  const returnStop = afterTrip.stops[afterTrip.stops.length - 1];
  let currentTime = timeToMinutes(returnStop.estimatedArrival);

  // Drive from Dura-Pak to OEL
  const toOel = getDistance(matrix, DURAPAK, OEL);
  currentTime += toOel.duration / 60;

  const pickupTime = oelPickup.pickupTimeMinutes ?? settings.oelPickupTimeMinutes;

  const oelStop: TripStop = {
    type: "oel_pickup",
    customerName: "OEL Warehouse",
    address: OEL.address,
    lat: OEL.lat,
    lng: OEL.lng,
    pallets: oelPickup.pallets,
    estimatedArrival: minutesToTime(currentTime),
    estimatedDeparture: minutesToTime(currentTime + pickupTime),
    distanceFromPrev: toOel.distance,
    durationFromPrev: toOel.duration,
  };

  currentTime += pickupTime;

  // Return to Dura-Pak
  const fromOel = getDistance(matrix, OEL, DURAPAK);
  currentTime += fromOel.duration / 60;

  const returnToDurapak: TripStop = {
    type: "return",
    address: DURAPAK.address,
    lat: DURAPAK.lat,
    lng: DURAPAK.lng,
    pallets: 0,
    estimatedArrival: minutesToTime(currentTime),
    estimatedDeparture: minutesToTime(currentTime),
    distanceFromPrev: fromOel.distance,
    durationFromPrev: fromOel.duration,
  };

  const mapsLink = `https://www.google.com/maps/dir/?api=1&origin=${DURAPAK.lat},${DURAPAK.lng}&destination=${DURAPAK.lat},${DURAPAK.lng}&waypoints=${OEL.lat},${OEL.lng}&travelmode=driving`;

  const oelTrip: Trip = {
    tripNumber: bestTripIdx + 2,
    stops: [oelStop, returnToDurapak],
    totalPallets: oelPickup.pallets,
    totalDistance: toOel.distance + fromOel.distance,
    totalDuration: toOel.duration + fromOel.duration + pickupTime * 60,
    mapsLink,
  };

  // Insert after bestTripIdx
  truck.trips.splice(bestTripIdx + 1, 0, oelTrip);

  // Renumber trips and recalculate subsequent trip times
  let shiftTime = pickupTime + (toOel.duration + fromOel.duration) / 60;
  for (let i = 0; i < truck.trips.length; i++) {
    truck.trips[i].tripNumber = i + 1;
    if (i > bestTripIdx + 1) {
      // Shift times for subsequent trips
      for (const stop of truck.trips[i].stops) {
        const arrMin = timeToMinutes(stop.estimatedArrival) + shiftTime;
        const depMin = timeToMinutes(stop.estimatedDeparture) + shiftTime;
        stop.estimatedArrival = minutesToTime(arrMin);
        stop.estimatedDeparture = minutesToTime(depMin);
        if (stop.recvClose) {
          stop.isLate = arrMin > timeToMinutes(stop.recvClose);
        }
        if (stop.recvOpen) {
          stop.isEarly = arrMin < timeToMinutes(stop.recvOpen);
        }
      }
    }
  }

  // Update truck totals
  truck.totalPallets += oelPickup.pallets;
  truck.totalDistance += oelTrip.totalDistance;
  truck.totalDuration += oelTrip.totalDuration;
}

export async function optimizeRoutes(
  stops: PlanStop[],
  oelPickup: OelPickup | null,
  departureTime: string,
  settings: Settings,
  apiKey: string
): Promise<OptimizedResult> {
  const warnings: string[] = [];
  const startTime = timeToMinutes(departureTime);

  if (stops.length === 0 && !oelPickup) {
    return {
      trucks: [],
      totalPallets: 0,
      totalDistance: 0,
      totalDuration: 0,
      warnings: ["No stops to optimize"],
    };
  }

  // Collect all unique locations for distance matrix
  const allLocations: { lat: number; lng: number }[] = [
    DURAPAK,
    ...stops.map((s) => ({ lat: s.lat, lng: s.lng })),
  ];
  if (oelPickup) {
    allLocations.push(OEL);
  }

  // Fetch distance matrix
  const matrix = await fetchDistanceMatrix(allLocations, allLocations, apiKey);

  // Determine number of trucks needed
  const totalPallets = stops.reduce((sum, s) => sum + s.pallets, 0);
  const numTrucks = stops.length === 0 ? 1 : Math.min(2, Math.ceil(totalPallets / (settings.palletCapacity * 2)) + (stops.length > 5 ? 1 : 0));
  const actualTrucks = Math.min(numTrucks, 2);

  // Cluster stops by proximity
  const clusters = clusterStopsByProximity(stops, actualTrucks);

  // Build routes for each truck
  const trucks: TruckRoute[] = [];
  let currentTime = startTime;

  for (let t = 0; t < clusters.length; t++) {
    if (clusters[t].length === 0) continue;

    const trips = buildTrips(clusters[t], matrix, currentTime, settings);

    const totalDist = trips.reduce((s, tr) => s + tr.totalDistance, 0);
    const totalDur = trips.reduce((s, tr) => s + tr.totalDuration, 0);
    const totalPal = trips.reduce((s, tr) => s + tr.totalPallets, 0);

    trucks.push({
      truckNumber: t + 1,
      trips,
      totalPallets: totalPal,
      totalDistance: totalDist,
      totalDuration: totalDur,
    });
  }

  // Insert OEL pickup trip if requested
  if (oelPickup && trucks.length > 0) {
    if (oelPickup.pallets > settings.palletCapacity) {
      warnings.push(
        `OEL pickup (${oelPickup.pallets} pallets) exceeds truck capacity (${settings.palletCapacity}). Capped at ${settings.palletCapacity}.`
      );
      oelPickup.pallets = settings.palletCapacity;
    }
    insertOelTrip(trucks, oelPickup, matrix, settings);
  } else if (oelPickup && trucks.length === 0) {
    // Only OEL pickup, no deliveries
    const toOel = getDistance(matrix, DURAPAK, OEL);
    const fromOel = getDistance(matrix, OEL, DURAPAK);
    const pickupTime = oelPickup.pickupTimeMinutes ?? settings.oelPickupTimeMinutes;
    let t = startTime + toOel.duration / 60;

    const oelTrip: Trip = {
      tripNumber: 1,
      stops: [
        {
          type: "oel_pickup",
          customerName: "OEL Warehouse",
          address: OEL.address,
          lat: OEL.lat,
          lng: OEL.lng,
          pallets: oelPickup.pallets,
          estimatedArrival: minutesToTime(t),
          estimatedDeparture: minutesToTime(t + pickupTime),
          distanceFromPrev: toOel.distance,
          durationFromPrev: toOel.duration,
        },
        {
          type: "return",
          address: DURAPAK.address,
          lat: DURAPAK.lat,
          lng: DURAPAK.lng,
          pallets: 0,
          estimatedArrival: minutesToTime(t + pickupTime + fromOel.duration / 60),
          estimatedDeparture: minutesToTime(t + pickupTime + fromOel.duration / 60),
          distanceFromPrev: fromOel.distance,
          durationFromPrev: fromOel.duration,
        },
      ],
      totalPallets: oelPickup.pallets,
      totalDistance: toOel.distance + fromOel.distance,
      totalDuration: toOel.duration + fromOel.duration + pickupTime * 60,
      mapsLink: `https://www.google.com/maps/dir/?api=1&origin=${DURAPAK.lat},${DURAPAK.lng}&destination=${DURAPAK.lat},${DURAPAK.lng}&waypoints=${OEL.lat},${OEL.lng}&travelmode=driving`,
    };

    trucks.push({
      truckNumber: 1,
      trips: [oelTrip],
      totalPallets: oelPickup.pallets,
      totalDistance: oelTrip.totalDistance,
      totalDuration: oelTrip.totalDuration,
    });
  }

  // Check for time window violations
  for (const truck of trucks) {
    for (const trip of truck.trips) {
      for (const stop of trip.stops) {
        if (stop.isLate) {
          warnings.push(
            `⚠️ ${stop.customerName} - Estimated arrival ${stop.estimatedArrival} is after closing time ${stop.recvClose}`
          );
        }
      }
    }
  }

  const totalDist = trucks.reduce((s, t) => s + t.totalDistance, 0);
  const totalDur = trucks.reduce((s, t) => s + t.totalDuration, 0);
  const totalPal = trucks.reduce((s, t) => s + t.totalPallets, 0);

  return {
    trucks,
    totalPallets: totalPal,
    totalDistance: totalDist,
    totalDuration: totalDur,
    warnings,
  };
}
