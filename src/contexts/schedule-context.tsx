
"use client";

import React, { createContext, useContext, useState, ReactNode } from 'react';
import type { ScheduleEvent, TeamConfig, RentalRates, Fleet } from '@/lib/types';
import { MOCK_TEAM_CONFIG, MOCK_RENTAL_RATES, MOCK_FLEET } from '@/lib/mock-data';
import { parse, isValid, format } from 'date-fns';

interface ScheduleContextType {
  schedule: ScheduleEvent[];
  setSchedule: React.Dispatch<React.SetStateAction<ScheduleEvent[]>>;
  teamConfig: TeamConfig[];
  setTeamConfig: React.Dispatch<React.SetStateAction<TeamConfig[]>>;
  rentalRates: RentalRates;
  setRentalRates: React.Dispatch<React.SetStateAction<RentalRates>>;
  fleet: Fleet;
  setFleet: React.Dispatch<React.SetStateAction<Fleet>>;
  updateScheduleEvent: (updatedEvent: ScheduleEvent) => void;
  addScheduleEvent: (newEvent: Partial<ScheduleEvent>) => void;
  processUploadedData: (data: { sheets: { [key: string]: any[] } }) => void;
  teamColors: { [key: string]: string };
}

const ScheduleContext = createContext<ScheduleContextType | undefined>(undefined);

const TEAM_NAME_MAP: { [key: string]: string } = {
    'Volleyball (MACU Volleyball team)': 'VB',
    'Women’s Soccer': 'WSOC',
    'Reserve Women’s Soccer': 'R-WSOC',
    'Men’s Soccer': 'MSOC',
    'Reserve Men’s Soccer': 'R-MSOC',
    'Developmental Men’s Soccer': 'D-MSOC',
    'Cross Country / Track & Field': 'XC-T&F',
    'Men’s Basketball': 'MBB',
    'JV Men’s Basketball': 'JV-MBB',
    'Women’s Basketball': 'WBB',
    'Reserve Women’s Basketball': 'R-WBB',
};

const generateTeamColors = (teamMap: { [key: string]: string }): { [key: string]: string } => {
    const colors = ["#8884d8", "#82ca9d", "#ffc658", "#ff8042", "#0088FE", "#00C49F", "#FFBB28", "#FF8042", "#a4de6c", "#d0ed57", "#ffc658"];
    const teamColors: { [key: string]: string } = {};
    let colorIndex = 0;
    Object.values(teamMap).forEach(acronym => {
        if (!teamColors[acronym]) {
            teamColors[acronym] = colors[colorIndex % colors.length];
            colorIndex++;
        }
    });
    return teamColors;
};

const getTeamDisplayName = (sheetName: string): string => {
    const trimmedSheetName = sheetName.trim().toLowerCase();
    for (const key in TEAM_NAME_MAP) {
        if (key.trim().toLowerCase() === trimmedSheetName) {
            const acronym = TEAM_NAME_MAP[key];
            const fullName = key.split('(')[0].trim();
            return `${acronym} (${fullName})`;
        }
    }
    return sheetName;
};

const parseExcelDate = (excelDate: any): Date | null => {
    if (!excelDate || String(excelDate).toLowerCase().trim() === 'tba') return null;
    // Handle Excel's serial date format
    if (typeof excelDate === 'number') {
        const excelEpoch = new Date(1899, 11, 30);
        const date = new Date(excelEpoch.getTime() + excelDate * 86400000); // 86400000 ms in a day
        if(isValid(date)) return date;
    }
    // Handle string dates
    if (typeof excelDate === 'string') {
        const date = new Date(excelDate);
        if(isValid(date)) return date;
    }
    // Handle native Date objects
    if (excelDate instanceof Date) {
        if(isValid(excelDate)) return excelDate;
    }
    return null;
}

const parseExcelTime = (excelTime: any): string => {
    if (!excelTime || String(excelTime).toLowerCase().trim() === 'tba' || String(excelTime).toLowerCase().trim() === 'tbd') {
        return "TBD";
    }
    
    let dateToFormat: Date | null = null;
    
    // Handle Excel's time format (fraction of a day)
    if (typeof excelTime === 'number' && excelTime < 1) {
        const totalSeconds = excelTime * 86400;
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const date = new Date();
        date.setHours(hours, minutes, 0, 0);
        dateToFormat = date;
    } else if (excelTime instanceof Date && isValid(excelTime)) {
        dateToFormat = excelTime;
    } else if (typeof excelTime === 'string') {
        // Try parsing common time formats
        const formats = ["h:mm a", "h:mm", "HH:mm", "hh:mm:ss a"];
        for(const fmt of formats) {
            const parsed = parse(excelTime, fmt, new Date());
            if(isValid(parsed)) {
                dateToFormat = parsed;
                break;
            }
        }
    }
    
    return dateToFormat ? format(dateToFormat, "h:mm a") : "TBD";
};


const combineDateAndTime = (date: Date | null, time: string | null): Date => {
    if (!date || !time || time.toLowerCase() === "tba" || time.toLowerCase() === "tbd") {
        return date || new Date(0); // Return a zero date if invalid
    }
    const timeParts = time.match(/(\d{1,2}):(\d{2})\s?(AM|PM)?/i);
    if (timeParts) {
        let hours = parseInt(timeParts[1], 10);
        const minutes = parseInt(timeParts[2], 10);
        const ampm = timeParts[3];

        if (ampm && ampm.toLowerCase() === 'pm' && hours < 12) {
            hours += 12;
        }
        if (ampm && ampm.toLowerCase() === 'am' && hours === 12) { // Midnight case
            hours = 0;
        }
        
        const newDate = new Date(date);
        newDate.setHours(hours, minutes, 0, 0);
        return newDate;
    }
    return date;
}


export const ScheduleProvider = ({ children }: { children: ReactNode }) => {
  const [schedule, setSchedule] = useState<ScheduleEvent[]>([]);
  const [teamConfig, setTeamConfig] = useState<TeamConfig[]>(MOCK_TEAM_CONFIG);
  const [rentalRates, setRentalRates] = useState<RentalRates>(MOCK_RENTAL_RATES);
  const [fleet, setFleet] = useState<Fleet>(MOCK_FLEET);
  const teamColors = generateTeamColors(TEAM_NAME_MAP);

  const updateScheduleEvent = (updatedEvent: ScheduleEvent) => {
    setSchedule(prev => prev.map(event => event.id === updatedEvent.id ? updatedEvent : event));
  };

  const addScheduleEvent = (newEventData: Partial<ScheduleEvent>) => {
    const newId = schedule.length > 0 ? Math.max(...schedule.map(e => e.id)) + 1 : 1;
    const fullCheckIn = combineDateAndTime(new Date(newEventData.checkIn || newEventData.date!), newEventData.checkInTime!);
    const fullCheckOut = combineDateAndTime(new Date(newEventData.checkOut || newEventData.date!), newEventData.checkOutTime!);

    const finalNewEvent: ScheduleEvent = {
        id: newId,
        team: newEventData.team || '',
        date: newEventData.date || new Date(),
        time: newEventData.time || 'TBD',
        opponent: newEventData.opponent || 'N/A',
        location: newEventData.location || 'TBD',
        distance: newEventData.distance || 0,
        checkIn: newEventData.checkIn || new Date(),
        checkInTime: newEventData.checkInTime || 'TBD',
        checkOut: newEventData.checkOut || new Date(),
        checkOutTime: newEventData.checkOutTime || 'TBD',
        fullCheckIn: fullCheckIn,
        fullCheckOut: fullCheckOut,
        needsTransportation: newEventData.needsTransportation ?? false,
        assignedVehicles: [],
    };
    setSchedule(prev => [...prev, finalNewEvent]);
  }

  const getCaseInsensitiveProp = (obj: any, key: string) => {
    const originalKey = Object.keys(obj).find(k => k.toLowerCase().trim() === key.toLowerCase().trim());
    return originalKey ? obj[originalKey] : undefined;
  }

  const processUploadedData = (data: { sheets: { [key: string]: any[] } }) => {
    const newSchedule: ScheduleEvent[] = [];
    let eventId = 1;

    for (const sheetName in data.sheets) {
        const teamDisplayName = getTeamDisplayName(sheetName);
        const sheetData = data.sheets[sheetName];

        sheetData.forEach(row => {
            const eventDateValue = getCaseInsensitiveProp(row, 'date');
            const eventTimeValue = getCaseInsensitiveProp(row, 'time');
            const opponent = getCaseInsensitiveProp(row, 'opponent') || getCaseInsensitiveProp(row, 'meet');
            const location = getCaseInsensitiveProp(row, 'location');
            
            const eventDate = parseExcelDate(eventDateValue);
            if (!eventDate) return; // Skip rows with invalid event dates

            const eventTime = parseExcelTime(eventTimeValue);

            const checkInDateValue = getCaseInsensitiveProp(row, 'check in');
            const checkInTimeValue = getCaseInsensitiveProp(row, 'check in time');
            const checkOutDateValue = getCaseInsensitiveProp(row, 'check out');
            const checkOutTimeValue = getCaseInsensitiveProp(row, 'check out time');

            const checkInDate = parseExcelDate(checkInDateValue);
            const checkInTime = parseExcelTime(checkInTimeValue);
            const checkOutDate = parseExcelDate(checkOutDateValue);
            const checkOutTime = parseExcelTime(checkOutTimeValue);
            
            let distance = Number(getCaseInsensitiveProp(row, 'distance from macu') || 0);

            const fullCheckIn = combineDateAndTime(checkInDate, checkInTime);
            const fullCheckOut = combineDateAndTime(checkOutDate, checkOutTime);
            
            if (isValid(fullCheckIn) && isValid(fullCheckOut)) {
              const isHomeGame = ["Gaulke Activity Center", "Jack Allen Field", "Dill Field", "Dill Soccer Field"].some(
                homeLocation => location?.toLowerCase().includes(homeLocation.toLowerCase())
              );
              
              newSchedule.push({
                  id: eventId++,
                  team: teamDisplayName,
                  date: eventDate,
                  time: eventTime || "TBA",
                  opponent: opponent || 'N/A',
                  location: location || "TBD",
                  distance: distance,
                  checkIn: checkInDate || eventDate,
                  checkInTime: checkInTime || "TBD",
                  checkOut: checkOutDate || eventDate,
                  checkOutTime: checkOutTime || "TBD",
                  fullCheckIn: fullCheckIn,
                  fullCheckOut: fullCheckOut,
                  needsTransportation: !isHomeGame && distance > 0,
                  assignedVehicles: [],
              });
            }
        });
    }
    setSchedule(newSchedule);
  }

  return (
    <ScheduleContext.Provider value={{
      schedule, setSchedule,
      teamConfig, setTeamConfig,
      rentalRates, setRentalRates,
      fleet, setFleet,
      updateScheduleEvent,
      addScheduleEvent,
      processUploadedData,
      teamColors,
    }}>
      {children}
    </ScheduleContext.Provider>
  );
};

export const useSchedule = () => {
  const context = useContext(ScheduleContext);
  if (context === undefined) {
    throw new Error('useSchedule must be used within a ScheduleProvider');
  }
  return context;
};
