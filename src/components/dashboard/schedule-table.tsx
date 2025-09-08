
"use client";

import * as React from "react";
import {
  ColumnDef,
  ColumnFiltersState,
  SortingState,
  VisibilityState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  FilterFn,
} from "@tanstack/react-table";
import { format, isValid, isSameDay, isBefore, startOfToday, isWithinInterval, startOfDay, eachDayOfInterval } from "date-fns";
import { DateRange } from "react-day-picker";
import { ArrowUpDown, Calendar as CalendarIcon, Save, Pencil, MoreHorizontal, PlusCircle, X as ClearIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover"
import { Calendar } from "@/components/ui/calendar"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import type { ScheduleEvent } from "@/lib/types";
import { useSchedule } from "@/contexts/schedule-context";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Label } from "../ui/label";
import { Switch } from "../ui/switch";


const TeamCell = ({ team, color }: { team: string, color: string }) => (
  <div className="flex items-center whitespace-nowrap">
    <span className="h-2 w-2 rounded-full mr-2" style={{ backgroundColor: color }}></span>
    <div className="font-medium">{team}</div>
  </div>
);

const combineDateAndTime = (date: Date, time: string): Date => {
    if (time.toLowerCase() === "tba" || time.toLowerCase() === "tbd") {
        return date; // Return just the date part if time is TBD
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

const EditableCell = ({
    getValue,
    row,
    column,
    updateData,
    isEditing,
}: {
    getValue: () => any,
    row: { original: ScheduleEvent },
    column: { id: string },
    updateData: (id: number, field: string, value: any) => void,
    isEditing: boolean,
}) => {
    const initialValue = getValue();
    const [value, setValue] = React.useState(initialValue);
    const isDateColumn = ['date', 'checkIn', 'checkOut'].includes(column.id);

    const onBlur = () => {
         if (['time', 'checkInTime', 'checkOutTime'].includes(column.id)) {
             if (!/^\d{1,2}:\d{2}\s(AM|PM)$/i.test(value) && value.toLowerCase() !== 'tbd' && value.toLowerCase() !== 'tba') {
                 setValue(initialValue);
                 return;
             }
             updateData(row.original.id, column.id, value);
         } else if (column.id === 'distance') {
             updateData(row.original.id, column.id, Number(value));
         } else if (!isDateColumn) {
             updateData(row.original.id, column.id, value);
         }
    };

    const handleDateSelect = (selectedDate?: Date) => {
        if (selectedDate) {
            setValue(selectedDate);
            updateData(row.original.id, column.id, selectedDate);
        }
    }


    React.useEffect(() => {
        setValue(initialValue);
    }, [initialValue]);

    if (!isEditing) {
        if (isDateColumn) {
            return isValid(new Date(value)) ? format(new Date(value), "MM/dd/yy") : "TBD";
        }
        if (column.id === 'distance') {
            return value > 0 ? `${value} miles` : "Home";
        }
        return <div className="px-3 py-2 whitespace-nowrap">{String(value || 'TBD')}</div>;
    }
    
    if (isDateColumn) {
        return (
             <Popover>
                <PopoverTrigger asChild>
                    <Button variant={"outline"} className={cn("w-[120px] justify-start text-left font-normal", !value && "text-muted-foreground")}>
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {value ? format(new Date(value), "MM/dd/yy") : <span>Pick a date</span>}
                    </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                    <Calendar
                        mode="single"
                        selected={new Date(value)}
                        onSelect={handleDateSelect}
                        initialFocus
                    />
                </PopoverContent>
            </Popover>
        )
    }

    return (
        <Input
            value={String(value || '')}
            onChange={(e) => setValue(e.target.value)}
            onBlur={onBlur}
            className="h-8"
        />
    );
};


const AddEventForm = ({ onSave, onCancel }: { onSave: (event: Partial<ScheduleEvent>) => void, onCancel: () => void }) => {
    const [newEvent, setNewEvent] = React.useState<Partial<ScheduleEvent>>({
        team: '',
        date: new Date(),
        time: '12:00 PM',
        opponent: '',
        location: '',
        distance: 0,
        checkIn: new Date(),
        checkInTime: '12:00 PM',
        checkOut: new Date(),
        checkOutTime: '12:00 PM',
        needsTransportation: false,
    });
    const { teamConfig } = useSchedule();

    const handleChange = (field: keyof ScheduleEvent, value: any) => {
        setNewEvent(prev => ({ ...prev, [field]: value }));
    };
    
    const handleSave = () => {
        onSave(newEvent);
    }

    return (
        <div className="grid gap-4 py-4">
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="team" className="text-right">Team</Label>
             <select id="team" value={newEvent.team} onChange={e => handleChange('team', e.target.value)} className="col-span-3">
                <option value="">Select a team</option>
                {teamConfig.map(t => <option key={t.id} value={t.name}>{t.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="opponent" className="text-right">Opponent</Label>
            <Input id="opponent" value={newEvent.opponent} onChange={e => handleChange('opponent', e.target.value)} className="col-span-3" />
          </div>
          <div className="grid grid-cols-4 items-center gap-4">
             <Label htmlFor="date" className="text-right">Date</Label>
             <Input id="date" type="date" value={format(newEvent.date || new Date(), 'yyyy-MM-dd')} onChange={e => handleChange('date', new Date(e.target.value))} className="col-span-3" />
          </div>
          {/* Add other fields here */}
          <DialogFooter>
              <Button variant="outline" onClick={onCancel}>Cancel</Button>
              <Button onClick={handleSave}>Save Event</Button>
          </DialogFooter>
        </div>
    );
}

const dateBetweenFilterFn: FilterFn<any> = (row, columnId, value) => {
    const eventCheckIn = startOfDay(row.original.fullCheckIn);
    const eventCheckOut = startOfDay(row.original.fullCheckOut);
    const filterValue = value as DateRange | undefined;

    if (!filterValue || !filterValue.from) {
        return true; // No filter applied if no date is selected
    }

    const from = startOfDay(filterValue.from);
    
    // If 'to' is not provided (single day selection), check for single day overlap
    if (!filterValue.to) {
        return isWithinInterval(from, { start: eventCheckIn, end: eventCheckOut });
    }
    
    const to = startOfDay(filterValue.to);

    // Check if the event's date range overlaps with the filter's date range
    const eventIsInRange = isWithinInterval(from, { start: eventCheckIn, end: eventCheckOut }) ||
                           isWithinInterval(to, { start: eventCheckIn, end: eventCheckOut }) ||
                           isWithinInterval(eventCheckIn, { start: from, end: to }) ||
                           isWithinInterval(eventCheckOut, { start: from, end: to });
                           
    return eventIsInRange;
};


const teamFilterFn: FilterFn<any> = (row, columnId, value) => {
    if (!value || value.length === 0) {
        return true;
    }
    const team = row.getValue(columnId) as string;
    return value.includes(team);
};

export function ScheduleTable() {
  const { schedule, teamColors, setSchedule, addScheduleEvent } = useSchedule();
  const [data, setData] = React.useState(schedule);
  const [isEditing, setIsEditing] = React.useState(false);
  const [sorting, setSorting] = React.useState<SortingState>([{ id: 'date', desc: false }]);
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([]);
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({});
  const [rowSelection, setRowSelection] = React.useState({});
  const { toast } = useToast();
  const [isAddEventOpen, setIsAddEventOpen] = React.useState(false);
  const [showPastEvents, setShowPastEvents] = React.useState(true);

  const [dateRange, setDateRange] = React.useState<DateRange | undefined>();
  
  const tableData = React.useMemo(() => {
    let filteredSchedule = isEditing ? data : schedule;
    if (!showPastEvents) {
        const today = startOfToday();
        filteredSchedule = filteredSchedule.filter(event => !isBefore(event.fullCheckIn, today));
    }
    return filteredSchedule;
  }, [schedule, data, isEditing, showPastEvents]);


  React.useEffect(() => {
    setData(schedule);
  }, [schedule]);

  const updateData = (eventId: number, field: string, value: any) => {
    setData(prev =>
      prev.map(row =>
        row.id === eventId ? { ...row, [field]: value } : row
      )
    );
  };

  const handleSave = () => {
    const updatedDataWithRecalculatedDates = data.map(event => {
        const fullCheckIn = combineDateAndTime(new Date(event.checkIn), event.checkInTime);
        const fullCheckOut = combineDateAndTime(new Date(event.checkOut), event.checkOutTime);
        return { ...event, fullCheckIn, fullCheckOut };
    });

    setSchedule(updatedDataWithRecalculatedDates);
    setIsEditing(false);
    toast({
        title: "Changes Saved",
        description: "Your schedule has been successfully updated.",
        variant: "success",
    });
  };
  
  const handleAddNewEvent = (event: Partial<ScheduleEvent>) => {
      addScheduleEvent(event);
      setIsAddEventOpen(false);
  }

  const handleEditToggle = () => {
    if (isEditing) {
      setData(schedule);
    }
    setIsEditing(!isEditing);
  };

  const columns = React.useMemo<ColumnDef<ScheduleEvent>[]>(() => [
        {
          accessorKey: "team",
          header: "Team",
          cell: ({ row }) => {
            const teamName = row.getValue("team") as string;
            const teamKey = teamName.split(' ')[0];
            const color = teamColors[teamKey] || '#8884d8';
            return <TeamCell team={teamName} color={color} />;
          },
           enableHiding: false,
           filterFn: teamFilterFn,
        },
        {
          accessorKey: "date",
          header: ({ column }) => (
            <Button
              variant="ghost"
              onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            >
              Event Date
              <ArrowUpDown className="ml-2 h-4 w-4" />
            </Button>
          ),
          cell: (props) => <EditableCell {...props} updateData={updateData} isEditing={isEditing} />,
          filterFn: dateBetweenFilterFn,
        },
        {
          accessorKey: "time",
          header: "Time",
          cell: (props) => <EditableCell {...props} updateData={updateData} isEditing={isEditing} />,
        },
        {
          accessorKey: "opponent",
          header: "Opponent/Meet",
          cell: (props) => <EditableCell {...props} updateData={updateData} isEditing={isEditing} />,
        },
        {
          accessorKey: "location",
          header: "Location",
          cell: (props) => <div className="truncate"><EditableCell {...props} updateData={updateData} isEditing={isEditing} /></div>,
          size: 150,
        },
        {
          accessorKey: "distance",
          header: "Distance",
          cell: (props) => <EditableCell {...props} updateData={updateData} isEditing={isEditing} />,
          size: 50,
        },
        {
            accessorKey: "checkIn",
            header: "Check In",
            cell: (props) => <EditableCell {...props} updateData={updateData} isEditing={isEditing} />,
        },
        {
            accessorKey: "checkInTime",
            header: "Check In Time",
            cell: (props) => <EditableCell {...props} updateData={updateData} isEditing={isEditing} />,
        },
        {
            accessorKey: "checkOut",
            header: "Check Out",
            cell: (props) => <EditableCell {...props} updateData={updateData} isEditing={isEditing} />,
        },
        {
            accessorKey: "checkOutTime",
            header: "Check Out Time",
            cell: (props) => <EditableCell {...props} updateData={updateData} isEditing={isEditing} />,
        },
        {
          accessorKey: "needsTransportation",
          header: "Transportation",
          cell: ({ row }) => {
            const needs = row.getValue("needsTransportation");
            return (
              <Badge variant={needs ? "default" : "secondary"}>
                {needs ? "Required" : "Not Required"}
              </Badge>
            );
          },
        },
        {
          id: "actions",
          enableHiding: false,
          cell: ({ row }) => {
            const event = row.original;
            return (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="h-8 w-8 p-0">
                    <span className="sr-only">Open menu</span>
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>Actions</DropdownMenuLabel>
                  <DropdownMenuItem
                    onClick={() => navigator.clipboard.writeText(String(event.id))}
                  >
                    Copy event ID
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            );
          },
        },
      ], [isEditing, teamColors]);

  const table = useReactTable({
    data: tableData,
    columns,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    state: {
      sorting,
      columnFilters,
      columnVisibility,
      rowSelection,
    },
    initialState: {
      pagination: {
        pageSize: 100,
      }
    },
    meta: {
        updateData,
    }
  });

  React.useEffect(() => {
    table.setPageSize(data.length > 0 ? data.length : 100);
  }, [data, table]);
  
  const uniqueTeams = React.useMemo(() => {
    const teams = new Set(schedule.map(event => event.team));
    return Array.from(teams).sort();
  }, [schedule]);

  const selectedTeams = (table.getColumn("team")?.getFilterValue() as string[]) ?? [];

  const { teamEventModifiers, teamModifierStyles } = React.useMemo(() => {
    const modifiers: { [key: string]: Date[] } = {};
    const styles: { [key: string]: React.CSSProperties } = {};
  
    schedule.forEach(event => {
      const teamKey = event.team.split(' ')[0]; // e.g., "VB"
      const color = teamColors[teamKey];
  
      if (color) {
        if (!modifiers[teamKey]) {
          modifiers[teamKey] = [];
          // Create a unique style for each team's dot
          styles[teamKey] = {
            '--team-dot-color': color
          } as React.CSSProperties;
        }
        
        // Add all days of the event to the modifier
        const tripDays = eachDayOfInterval({ start: event.fullCheckIn, end: event.fullCheckOut });
        tripDays.forEach(day => {
            modifiers[teamKey].push(startOfDay(day));
        })
      }
    });
  
    return { teamEventModifiers: modifiers, teamModifierStyles: styles };
  }, [schedule, teamColors]);

  React.useEffect(() => {
    table.getColumn('date')?.setFilterValue(dateRange)
  }, [dateRange, table]);


  return (
    <div className="w-full">
      <div className="flex items-center py-4 gap-2 flex-wrap">
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="outline" className="w-[280px] justify-start text-left font-normal">
                    <span>{selectedTeams.length === 0 ? "Filter by team..." : selectedTeams.length > 2 ? `${selectedTeams.length} teams selected` : selectedTeams.join(', ')}</span>
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-[280px]" align="start">
                <DropdownMenuLabel>Filter by Team</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {uniqueTeams.map(team => (
                     <DropdownMenuCheckboxItem
                        key={team}
                        checked={selectedTeams.includes(team)}
                        onCheckedChange={(checked) => {
                            const currentTeams = selectedTeams;
                            const newTeams = checked
                                ? [...currentTeams, team]
                                : currentTeams.filter(t => t !== team);
                            table.getColumn("team")?.setFilterValue(newTeams.length > 0 ? newTeams : undefined);
                        }}
                    >
                        <div className="whitespace-nowrap">{team}</div>
                    </DropdownMenuCheckboxItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>

        <Popover>
            <PopoverTrigger asChild>
                <Button variant={"outline"} className={cn("w-[280px] justify-start text-left font-normal", !dateRange && "text-muted-foreground")}>
                    <CalendarIcon className="mr-2 h-4 w-4" />
                     {dateRange?.from ? (
                        dateRange.to ? (
                            <>
                            {format(dateRange.from, "LLL dd, y")} -{" "}
                            {format(dateRange.to, "LLL dd, y")}
                            </>
                        ) : (
                            format(dateRange.from, "LLL dd, y")
                        )
                        ) : (
                        <span>Pick a date</span>
                    )}
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                    mode="range"
                    selected={dateRange}
                    onSelect={setDateRange}
                    initialFocus
                    className="rounded-lg border shadow-sm"
                    modifiers={teamEventModifiers}
                    modifiersStyles={teamModifierStyles}
                />
            </PopoverContent>
        </Popover>
        {dateRange && <Button variant="ghost" onClick={() => setDateRange(undefined)}><ClearIcon className="mr-2 h-4 w-4"/>Clear</Button>}

        <div className="flex items-center space-x-2 ml-auto">
            <Switch id="show-past" checked={showPastEvents} onCheckedChange={setShowPastEvents} />
            <Label htmlFor="show-past">Show Past Events</Label>
        </div>

         <div className="flex gap-2">
            <Dialog open={isAddEventOpen} onOpenChange={setIsAddEventOpen}>
                <DialogTrigger asChild>
                    <Button variant="outline"><PlusCircle className="mr-2 h-4 w-4" /> Add Event</Button>
                </DialogTrigger>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Add New Schedule Event</DialogTitle>
                    </DialogHeader>
                    <AddEventForm onSave={handleAddNewEvent} onCancel={() => setIsAddEventOpen(false)} />
                </DialogContent>
            </Dialog>
            {isEditing && (
                 <Button variant="outline" onClick={handleEditToggle}>
                    Cancel
                </Button>
            )}
            {isEditing ? (
                 <Button onClick={handleSave}>
                    <Save className="mr-2 h-4 w-4" />
                    Save Changes
                </Button>
            ) : (
                <Button onClick={handleEditToggle}>
                    <Pencil className="mr-2 h-4 w-4" />
                    Edit Schedule
                </Button>
            )}
        </div>
      </div>
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  return (
                    <TableHead key={header.id} style={{width: header.getSize() !== 150 ? `${header.getSize()}px` : undefined}}>
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && "selected"}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id} className="whitespace-nowrap">
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext()
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={table.getAllColumns().length}
                  className="h-24 text-center"
                >
                  No results. Upload a schedule file to get started or clear filters.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
       <div className="flex items-center justify-end space-x-2 py-4">
        {table.getPageCount() > 1 && table.getState().pagination.pageSize < table.getRowCount() && (
            <>
                <Button
                variant="outline"
                size="sm"
                onClick={() => table.previousPage()}
                disabled={!table.getCanPreviousPage()}
                >
                Previous
                </Button>
                <Button
                variant="outline"
                size="sm"
                onClick={() => table.nextPage()}
                disabled={!table.getCanNextPage()}
                >
                Next
                </Button>
            </>
        )}
      </div>
    </div>
  );
}



