export interface Customer {
  id: number;
  name: string;
  address: string;
  lat: number;
  lng: number;
  recvOpen: string;
  recvClose: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface PlanStop {
  customerId: number;
  customerName: string;
  address: string;
  lat: number;
  lng: number;
  pallets: number;
  recvOpen: string;
  recvClose: string;
}

export interface OelPickup {
  pallets: number;
  pickupTimeMinutes?: number;
}

export interface Plan {
  id: number;
  date: string;
  departureTime: string;
  status: "unplanned" | "planned" | "optimized";
  stops: PlanStop[];
  oelPickup: OelPickup | null;
  optimizedResult: OptimizedResult | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface TripStop {
  type: "delivery" | "oel_pickup" | "reload" | "return";
  customerId?: number;
  customerName?: string;
  address: string;
  lat: number;
  lng: number;
  pallets: number;
  estimatedArrival: string;
  estimatedDeparture: string;
  recvOpen?: string;
  recvClose?: string;
  isLate?: boolean;
  isEarly?: boolean;
  distanceFromPrev?: number;
  durationFromPrev?: number;
}

export interface Trip {
  tripNumber: number;
  stops: TripStop[];
  totalPallets: number;
  totalDistance: number;
  totalDuration: number;
  mapsLink: string;
}

export interface TruckRoute {
  truckNumber: number;
  trips: Trip[];
  totalPallets: number;
  totalDistance: number;
  totalDuration: number;
}

export interface OptimizedResult {
  trucks: TruckRoute[];
  totalPallets: number;
  totalDistance: number;
  totalDuration: number;
  warnings: string[];
}

export interface Settings {
  averageSpeedKmh: number;
  stopTimeMinutes: number;
  oelPickupTimeMinutes: number;
  reloadTimeMinutes: number;
  palletCapacity: number;
}

export const DURAPAK = {
  name: "Dura-Pak (Depot)",
  address: "Montreal, QC",
  lat: 45.5477,
  lng: -73.6567,
};

export const OEL = {
  name: "OEL Warehouse",
  address: "151 Av. Reverchon, Pointe-Claire, QC H9P 1K1",
  lat: 45.4661,
  lng: -73.7832,
};
