
export interface ScheduleEvent {
  id: number;
  team: string;
  date: Date;
  time: string;
  opponent: string;
  location: string;
  checkIn: Date;
  checkOut: Date;
  checkInTime: string;
  checkOutTime: string;
  fullCheckIn: Date;
  fullCheckOut: Date;
  distance: number;
  needsTransportation: boolean;
  assignedVehicles?: string[];
}

export interface TeamConfig {
  id: string;
  name: string;
  vans: number;
  busEligible: boolean;
  busOnly?: boolean; // e.g. for WSOC, XC
  busAndVan?: boolean; // e.g. for R-MSOC
  priority?: number; // 1 = highest
}

export interface RentalRates {
  cappsDaily: number;
  enterpriseDaily: number;
  enterpriseMonthly: number;
  cappsMileageLimit: number;
  cappsOverageFee: number;
}

export interface Fleet {
    totalOwnedVans: number;
    totalOwnedBuses: number;
}

export interface LocationDistance {
    id: string;
    location: string;
    distance: number;
}
