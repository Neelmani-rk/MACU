
"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { format, isSameDay } from 'date-fns';
import { cn } from "@/lib/utils";
import type { ScheduleEvent } from "@/lib/types";
import { Car, Bus } from "lucide-react";
import { useSchedule } from "@/contexts/schedule-context";

interface DailyCardProps {
    date: Date;
    events: ScheduleEvent[];
    totalOwnedVans: number;
}

export function DailyCard({ date, events, totalOwnedVans }: DailyCardProps) {
    const { rentalRates, teamColors, schedule } = useSchedule();
    
    // Find all events that are ONGOING on this day for cost/van calculation
    const eventsOngoingOnDay = schedule.filter(event => 
        event.needsTransportation &&
        isSameDay(date, event.date)
    );

    const vansOnDay = eventsOngoingOnDay.reduce((sum, event) => sum + (event.assignedVehicles?.filter(v => v.includes("Van")).length || 0), 0);
    const busOnDay = eventsOngoingOnDay.some(event => event.assignedVehicles?.some(v => v.startsWith("MACU-Bus")));
    const rentalsOnDay = eventsOngoingOnDay.reduce((sum, event) => sum + (event.assignedVehicles?.filter(v => v.startsWith("Rental")).length || 0), 0);
    const costForDay = rentalsOnDay * rentalRates.enterpriseDaily;

    const isSufficient = rentalsOnDay === 0;

    return (
        <Card className={cn("h-full flex flex-col w-full min-w-[300px]", isSufficient ? "" : "border-destructive/50")}>
            <CardHeader className="pb-2">
                <div className="flex justify-between items-center">
                    <CardTitle className="text-base font-bold">{format(date, "EEE, MMM d")}</CardTitle>
                    <div className="flex items-center gap-2 text-sm">
                        {busOnDay && <Bus className="h-5 w-5 text-amber-600" />}
                        <div className="flex items-center gap-1">
                            <Car className="h-5 w-5" />
                            <span className="font-semibold">{vansOnDay}/{totalOwnedVans}</span>
                        </div>
                    </div>
                </div>
            </CardHeader>
            <CardContent className="flex-grow flex flex-col pt-2">
                <div className="mb-2 text-center">
                    {isSufficient ? (
                        <Badge variant="secondary" className="w-full justify-center">Fleet Sufficient</Badge>
                    ) : (
                        <Badge variant="destructive" className="w-full justify-center">{rentalsOnDay} Rental(s) Needed</Badge>
                    )}
                    <p className="text-xs text-muted-foreground mt-1">Est. Rental Cost: ${costForDay.toFixed(2)}</p>
                </div>
                
                <p className="text-xs font-semibold text-muted-foreground uppercase mb-2">Scheduled Events ({events.length})</p>
                
                <div className="space-y-2 flex-grow overflow-y-auto pr-1">
                    {events.map(event => {
                         const teamAcronym = event.team.split(' ')[0];
                         const teamColor = teamColors[teamAcronym] || '#A1A1AA'; // default zinc color
                         return (
                            <div key={event.id} className="p-2 border rounded-md" style={{ borderLeftColor: teamColor, borderLeftWidth: '4px' }}>
                                <div className="flex justify-between items-start">
                                    <div>
                                        <p className="font-semibold text-sm leading-tight">{teamAcronym}</p>
                                        <p className="text-xs text-muted-foreground">vs {event.opponent}</p>
                                    </div>
                                </div>
                                 <div className="text-xs text-muted-foreground mt-2 flex flex-wrap gap-1">
                                    {event.assignedVehicles?.map(van => (
                                        <Badge key={van} variant={van.startsWith('Rental') ? "destructive" : van.startsWith('MACU-Bus') ? "default" : "outline"} className="px-1.5 py-0.5 text-[10px] leading-tight">
                                          {van}
                                        </Badge>
                                    ))}
                                </div>
                            </div>
                        )
                    })}
                     {events.length === 0 && <div className="flex items-center justify-center h-full"><p className="text-xs text-muted-foreground text-center pt-4">No events scheduled for this day.</p></div>}
                </div>
            </CardContent>
        </Card>
    );
}
