
"use client";

import { useSchedule } from "@/contexts/schedule-context";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ScheduleTable } from "@/components/dashboard/schedule-table";
import { useMemo } from "react";
import { addDays, format, isSameDay, getMonth, getYear, startOfMonth, endOfMonth, eachDayOfInterval, eachMonthOfInterval, startOfYear, endOfYear, differenceInDays, isWithinInterval, isAfter, startOfToday } from "date-fns";
import type { ScheduleEvent, TeamConfig } from "@/lib/types";
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { ChartContainer, ChartTooltipContent } from "@/components/ui/chart";

const getPeakVehicleInfo = (schedule: ScheduleEvent[], teamConfig: TeamConfig[]) => {
    if (!schedule || schedule.length === 0) {
        return { peakDay: "N/A", vehiclesRequired: 0, nextEventVehicles: 0 };
    }

    const today = startOfToday();

    const futureEvents = schedule.filter(event => event.fullCheckIn >= today && event.needsTransportation);
    
    if (futureEvents.length === 0) {
       return { peakDay: "N/A", vehiclesRequired: 0, nextEventVehicles: 0 };
    }

    let nextEventVehicles = 0;
    const sortedFutureEvents = [...futureEvents].sort((a, b) => a.fullCheckIn.getTime() - b.fullCheckIn.getTime());
    if (sortedFutureEvents.length > 0) {
        const nextEventDate = sortedFutureEvents[0].fullCheckIn;
        const nextEvents = sortedFutureEvents.filter(e => isSameDay(e.fullCheckIn, nextEventDate));
        nextEventVehicles = nextEvents.reduce((acc, event) => {
            const config = teamConfig.find(tc => tc.name.toLowerCase().includes(event.team.split(' ')[0].toLowerCase()));
            if (!config) return acc;
            
            if(config.busOnly) return acc + 3;
            if(config.busAndVan) return acc + 4;
            return acc + (config.vans || 0);
        }, 0);
    }


    const dailyVehicleNeeds: { [key: string]: number } = {};

    schedule.forEach(event => {
        if (!event.needsTransportation) return;

        const config = teamConfig.find(tc => tc.name.toLowerCase().includes(event.team.split(' ')[0].toLowerCase()));
        if (!config) return;

        let vansNeeded = 0;
        if (config.busOnly) vansNeeded = 3;
        else if (config.busAndVan) vansNeeded = 4;
        else vansNeeded = config.vans || 0;
       
        const daysOfTrip = eachDayOfInterval({start: event.fullCheckIn, end: event.fullCheckOut});

        daysOfTrip.forEach(day => {
            const dateStr = format(day, "yyyy-MM-dd");
            dailyVehicleNeeds[dateStr] = (dailyVehicleNeeds[dateStr] || 0) + vansNeeded;
        });
    });

    let peakDay = "N/A";
    let vehiclesRequired = 0;
    for (const date in dailyVehicleNeeds) {
        if (dailyVehicleNeeds[date] > vehiclesRequired) {
            vehiclesRequired = dailyVehicleNeeds[date];
            peakDay = date;
        }
    }

    return { 
        peakDay: peakDay !== "N/A" ? format(new Date(peakDay), "MMM d, yyyy") : "N/A", 
        vehiclesRequired,
        nextEventVehicles
    };
};

const calculateEstimatedCost = (
    schedule: ScheduleEvent[], 
    teamConfig: TeamConfig[], 
    rates: any, 
    fleet: any
) => {
    let totalRentalCost = 0;
    const today = new Date();
    const currentMonthStart = startOfMonth(today);
    const currentMonthEnd = endOfMonth(today);
    
    // --- Master Allocation Logic ---
    const sortedEvents = [...schedule]
        .filter(e => e.needsTransportation && e.fullCheckOut && isAfter(e.fullCheckOut, startOfToday()))
        .sort((a, b) => {
            if(a.fullCheckIn.getTime() !== b.fullCheckIn.getTime()) {
                return a.fullCheckIn.getTime() - b.fullCheckIn.getTime();
            }
            const priorityA = teamConfig.find(tc => tc.name.toLowerCase().includes(a.team.split(' ')[0].toLowerCase()))?.priority || 99;
            const priorityB = teamConfig.find(tc => tc.name.toLowerCase().includes(b.team.split(' ')[0].toLowerCase()))?.priority || 99;
            return priorityA - priorityB;
        });

    const ownedVansState: { id: string; freeAfter: Date }[] = Array.from({ length: fleet.totalOwnedVans }, (_, i) => ({
        id: `MACU Van ${i + 1}`,
        freeAfter: new Date(0), 
    }));
    const busStateInternal = { id: 'B1', freeAfter: new Date(0) };
    
    // Process each event chronologically to assign vehicles
    sortedEvents.forEach(event => {
        const config = teamConfig.find(tc => tc.name.toLowerCase().includes(event.team.split(' ')[0].toLowerCase()));
        if (!config || !event.fullCheckIn) return;

        let vansStillNeeded = config.vans;
        let busStillNeeded = config.busAndVan ? 1 : (config.busOnly ? 1 : 0);
        
        // 1. Attempt Bus Allocation first
        if (busStillNeeded > 0 && busStateInternal.freeAfter <= event.fullCheckIn) {
            busStateInternal.freeAfter = event.fullCheckOut;
            busStillNeeded = 0;
            if(config.busOnly) vansStillNeeded = 0;
        }
        
        // 2. Allocate available owned vans
        if (vansStillNeeded > 0) {
            ownedVansState.sort((a, b) => a.freeAfter.getTime() - b.freeAfter.getTime());
            for(const van of ownedVansState) {
                if (vansStillNeeded > 0 && van.freeAfter <= event.fullCheckIn) {
                    van.freeAfter = event.fullCheckOut;
                    vansStillNeeded--;
                }
            }
        }

        const totalVehiclesNeeded = (busStillNeeded * 3) + vansStillNeeded;

        // 3. Allocate rental vans if still needed and calculate cost
        if (totalVehiclesNeeded > 0) {
            const eventStart = new Date(event.fullCheckIn);
            const eventEnd = new Date(event.fullCheckOut);
            
            if (isWithinInterval(eventStart, { start: currentMonthStart, end: currentMonthEnd }) ||
                isWithinInterval(eventEnd, { start: currentMonthStart, end: currentMonthEnd }) ||
                (eventStart < currentMonthStart && eventEnd > currentMonthEnd)) {

                const rentalStart = isAfter(eventStart, currentMonthStart) ? eventStart : currentMonthStart;
                const rentalEnd = isAfter(currentMonthEnd, eventEnd) ? eventEnd : currentMonthEnd;
                
                const rentalDurationDays = differenceInDays(rentalEnd, rentalStart) + 1;
                
                if (rentalDurationDays > 0) {
                    totalRentalCost += totalVehiclesNeeded * rentalDurationDays * rates.enterpriseDaily;
                }
            }
        }
    });

    return totalRentalCost;
};


export default function DashboardPage() {
  const { schedule, teamConfig, rentalRates, fleet, teamColors } = useSchedule();
  
  const { peakDay, vehiclesRequired, nextEventVehicles } = useMemo(() => getPeakVehicleInfo(schedule, teamConfig), [schedule, teamConfig]);
  const estimatedCost = useMemo(() => calculateEstimatedCost(schedule, teamConfig, rentalRates, fleet), [schedule, teamConfig, rentalRates, fleet]);

  const upcomingEvents = useMemo(() => {
    const today = startOfToday();
    return schedule.filter(e => e.fullCheckIn >= today).length;
  }, [schedule]);

  const monthlyVanData = useMemo(() => {
    const today = new Date();
    const yearStart = startOfYear(today);
    const yearEnd = endOfYear(today);
    const months = eachMonthOfInterval({ start: yearStart, end: yearEnd });

    return months.map(monthStart => {
      const monthName = format(monthStart, 'MMM');
      const monthEnd = endOfMonth(monthStart);
      const daysInMonth = eachDayOfInterval({start: monthStart, end: monthEnd});
      
      let maxVans = 0;

      daysInMonth.forEach(day => {
        let vansForDay = 0;
        schedule.forEach(event => {
          if (event.needsTransportation && isWithinInterval(day, { start: event.fullCheckIn, end: event.fullCheckOut})) {
            const config = teamConfig.find(tc => tc.name.toLowerCase().includes(event.team.split(' ')[0].toLowerCase()));
             if (config) {
                if(config.busOnly) vansForDay += 3;
                else if (config.busAndVan) vansForDay += 4;
                else vansForDay += config.vans || 0;
             }
          }
        });
        if (vansForDay > maxVans) {
          maxVans = vansForDay;
        }
      });
      
      return { name: monthName, 'Vans Required': maxVans };
    });
  }, [schedule, teamConfig]);


  const ganttChartData = useMemo(() => {
    return schedule.map((event) => {
        const teamKey = event.team.split(' ')[0];
        const color = teamColors[teamKey] || '#8884d8';
        return {
            name: teamKey,
            range: [event.fullCheckIn.getTime(), event.fullCheckOut.getTime()],
            fill: color,
            label: `${event.team} vs ${event.opponent}`
        };
    }).sort((a,b) => a.range[0] - b.range[0]);
  }, [schedule, teamColors]);

  const monthlyEventData = useMemo(() => {
     const today = new Date();
     const yearStart = startOfYear(today);
     const yearEnd = endOfYear(today);
     const months = eachMonthOfInterval({ start: yearStart, end: yearEnd });

     return months.map(monthStart => {
        const monthName = format(monthStart, 'MMM');
        const eventCount = schedule.filter(e => getMonth(e.date) === getMonth(monthStart)).length;
        return { name: monthName, 'Total Events': eventCount };
     });

  }, [schedule]);


  return (
    <div className="space-y-8">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Events</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{schedule.length}</div>
            <p className="text-xs text-muted-foreground">{upcomingEvents} upcoming</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Vehicles Required</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{nextEventVehicles}</div>
            <p className="text-xs text-muted-foreground">For next event</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Peak Demand</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{vehiclesRequired} Vans</div>
            <p className="text-xs text-muted-foreground">On {peakDay}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Estimated Cost</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${estimatedCost.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</div>
            <p className="text-xs text-muted-foreground">For this month</p>
          </CardContent>
        </Card>
      </div>
      
      <Card>
          <CardHeader>
          <CardTitle>Schedule Overview</CardTitle>
          </CardHeader>
          <CardContent>
             <ScheduleTable />
          </CardContent>
      </Card>
      
      <div className="space-y-8">
        <Card>
            <CardHeader>
                <CardTitle>Vans Required Per Month</CardTitle>
                <CardDescription>Peak number of vans needed each month throughout the year.</CardDescription>
            </CardHeader>
            <CardContent>
                <ChartContainer config={{ 'Vans Required': { label: 'Vans', color: 'hsl(var(--chart-1))' } }}>
                    <ResponsiveContainer width="100%" height={300}>
                        <LineChart data={monthlyVanData}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="name" />
                            <YAxis allowDecimals={false} />
                            <Tooltip content={<ChartTooltipContent />} />
                            <Legend />
                            <Line type="monotone" dataKey="Vans Required" stroke="var(--color-vans-required)" activeDot={{ r: 8 }} />
                        </LineChart>
                    </ResponsiveContainer>
                </ChartContainer>
            </CardContent>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
             <Card>
                <CardHeader>
                    <CardTitle>Event Concurrency by Team</CardTitle>
                     <CardDescription>Gantt chart showing overlapping events.</CardDescription>
                </CardHeader>
                <CardContent>
                    <ChartContainer config={{}}>
                        <ResponsiveContainer width="100%" height={300}>
                            <BarChart data={ganttChartData} layout="vertical" margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                                <CartesianGrid strokeDasharray="3 3" />
                                <XAxis type="number" domain={['dataMin', 'dataMax']} tickFormatter={(time) => format(new Date(time), 'MMM d')} />
                                <YAxis dataKey="name" type="category" width={80} />
                                <Tooltip 
                                    labelFormatter={(value, payload) => payload[0]?.payload.label}
                                    formatter={(value, name, props) => {
                                        if(name === 'range' && Array.isArray(value)) {
                                            const [start, end] = value;
                                            return [`${format(new Date(start), 'MMM d')} - ${format(new Date(end), 'MMM d')}`,'Duration'];
                                        }
                                        return [value, name];
                                    }}
                                />
                                <Bar dataKey="range" />
                            </BarChart>
                        </ResponsiveContainer>
                    </ChartContainer>
                </CardContent>
             </Card>
            <Card>
                <CardHeader>
                    <CardTitle>Total Events Per Month</CardTitle>
                    <CardDescription>Number of events scheduled each month.</CardDescription>
                </CardHeader>
                <CardContent>
                   <ChartContainer config={{ 'Total Events': { label: 'Events', color: 'hsl(var(--chart-2))' } }}>
                        <ResponsiveContainer width="100%" height={300}>
                            <BarChart data={monthlyEventData}>
                                <CartesianGrid strokeDasharray="3 3" />
                                <XAxis dataKey="name" />
                                <YAxis allowDecimals={false}/>
                                <Tooltip content={<ChartTooltipContent />} />
                                <Legend />
                                <Bar dataKey="Total Events" fill="var(--color-total-events)" />
                            </BarChart>
                        </ResponsiveContainer>
                   </ChartContainer>
                </CardContent>
            </Card>
        </div>
      </div>

    </div>
  );
}

    