
import type { ScheduleEvent, TeamConfig, RentalRates, Fleet } from './types';

export const MOCK_SCHEDULE: ScheduleEvent[] = [];

// Updated based on user's hard rules
export const MOCK_TEAM_CONFIG: TeamConfig[] = [
  { id: 'WSOC', name: "WSOC (Women’s Soccer)", vans: 3, busEligible: true, busOnly: true, priority: 2 },
  { id: 'VB', name: 'VB (Volleyball)', vans: 2, busEligible: false, priority: 2 },
  { id: 'MSOC', name: "MSOC (Men’s Soccer)", vans: 3, busEligible: false, priority: 1 },
  { id: 'R-MSOC', name: "R-MSOC (Reserve Men’s Soccer)", vans: 1, busEligible: true, busAndVan: true, priority: 4 },
  { id: 'D-MSOC', name: 'D-MSOC (Developmental Men’s Soccer)', vans: 3, busEligible: true, busOnly: true, priority: 3 },
  { id: 'XC-T&F', name: 'XC-T&F (Cross Country / Track & Field)', vans: 3, busEligible: true, busOnly: true, priority: 3 },
  { id: 'JV-MBB', name: 'JV-MBB (JV Men’s Basketball)', vans: 2, busEligible: false, priority: 4 },
  { id: 'MBB', name: 'MBB (Men’s Basketball)', vans: 3, busEligible: false, priority: 1 },
  { id: 'WBB', name: "WBB (Women’s Basketball)", vans: 2, busEligible: false, priority: 2 },
  { id: 'R-WBB', name: "R-WBB (Reserve Women’s Basketball)", vans: 2, busEligible: false, priority: 4 },
  { id: 'R-WSOC', name: "R-WSOC (Reserve Women’s Soccer)", vans: 2, busEligible: false, priority: 4 },
];


export const MOCK_RENTAL_RATES: RentalRates = {
  cappsDaily: 200,
  enterpriseDaily: 154.35,
  enterpriseMonthly: 3000,
  cappsMileageLimit: 400,
  cappsOverageFee: 0.35,
};

export const MOCK_FLEET: Fleet = {
  totalOwnedVans: 4,
  totalOwnedBuses: 1,
};
