
"use client";

import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useSchedule } from "@/contexts/schedule-context";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { PlusCircle, Trash2, Save } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";

const teamConfigSchema = z.object({
  id: z.string(),
  name: z.string().min(1, "Team name is required."),
  vans: z.coerce.number().min(0, "Vans must be 0 or more."),
  busEligible: z.boolean(),
});

const rentalRatesSchema = z.object({
  cappsDaily: z.coerce.number().min(0),
  enterpriseDaily: z.coerce.number().min(0),
  enterpriseMonthly: z.coerce.number().min(0),
  cappsMileageLimit: z.coerce.number().min(0),
  cappsOverageFee: z.coerce.number().min(0),
});

const fleetSchema = z.object({
  totalOwnedVans: z.coerce.number().min(0),
  totalOwnedBuses: z.coerce.number().min(0),
});

const configurationSchema = z.object({
  teams: z.array(teamConfigSchema),
  rates: rentalRatesSchema,
  fleet: fleetSchema,
});

export default function ConfigurationPage() {
  const { teamConfig, setTeamConfig, rentalRates, setRentalRates, fleet, setFleet } = useSchedule();
  const { toast } = useToast();

  const form = useForm<z.infer<typeof configurationSchema>>({
    resolver: zodResolver(configurationSchema),
    defaultValues: {
      teams: teamConfig,
      rates: rentalRates,
      fleet: fleet,
    },
    mode: "onChange",
  });

  const { fields: teamFields, append: appendTeam, remove: removeTeam } = useFieldArray({
    control: form.control,
    name: "teams",
  });

  const onSubmit = (data: z.infer<typeof configurationSchema>) => {
    setTeamConfig(data.teams);
    setRentalRates(data.rates);
    setFleet(data.fleet);
    toast({
      title: "Configuration Saved",
      description: "Your settings have been updated successfully.",
    });
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        <Card>
          <CardHeader>
            <CardTitle>Team Transportation Rules</CardTitle>
            <CardDescription>Define the number of vans and bus eligibility for each team. Add or remove teams as needed.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {teamFields.map((field, index) => (
              <div key={field.id} className="p-4 border rounded-lg space-y-4 relative bg-card">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <FormField
                    control={form.control}
                    name={`teams.${index}.name`}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Team Name</FormLabel>
                        <FormControl><Input {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name={`teams.${index}.vans`}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Vans Required</FormLabel>
                        <FormControl><Input type="number" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name={`teams.${index}.busEligible`}
                    render={({ field }) => (
                      <FormItem className="flex flex-col pt-2">
                        <FormLabel>Bus Eligible</FormLabel>
                        <FormControl>
                            <div className="flex items-center space-x-2 h-10">
                                <Switch id={`bus-eligible-${index}`} checked={field.value} onCheckedChange={field.onChange} />
                                <Label htmlFor={`bus-eligible-${index}`}>{field.value ? "Yes" : "No"}</Label>
                            </div>
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </div>
                <Button variant="ghost" size="icon" className="absolute top-2 right-2 text-muted-foreground hover:text-destructive" onClick={() => removeTeam(index)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              onClick={() => appendTeam({ id: `new_${Date.now()}`, name: '', vans: 0, busEligible: false })}
            >
              <PlusCircle className="mr-2 h-4 w-4" /> Add New Team
            </Button>
          </CardContent>
        </Card>

         <Card>
          <CardHeader>
            <CardTitle>Fleet Configuration</CardTitle>
            <CardDescription>Set the total number of vans and buses in the MACU fleet.</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <FormField control={form.control} name="fleet.totalOwnedVans" render={({ field }) => (
              <FormItem><FormLabel>Total Owned Vans</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
            )}/>
            <FormField control={form.control} name="fleet.totalOwnedBuses" render={({ field }) => (
              <FormItem><FormLabel>Total Owned Buses</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
            )}/>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Rental & Vehicle Costs</CardTitle>
            <CardDescription>Set the pricing for rental vehicles to be used in cost optimization.</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <FormField control={form.control} name="rates.cappsDaily" render={({ field }) => (
              <FormItem><FormLabel>CAPPS Daily Rate ($)</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl><FormMessage /></FormItem>
            )}/>
            <FormField control={form.control} name="rates.enterpriseDaily" render={({ field }) => (
              <FormItem><FormLabel>Enterprise Daily Rate ($)</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl><FormMessage /></FormItem>
            )}/>
            <FormField control={form.control} name="rates.enterpriseMonthly" render={({ field }) => (
              <FormItem><FormLabel>Enterprise Monthly Rate ($)</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl><FormMessage /></FormItem>
            )}/>
             <FormField control={form.control} name="rates.cappsMileageLimit" render={({ field }) => (
              <FormItem><FormLabel>CAPPS Mileage Limit (mi)</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
            )}/>
            <FormField control={form.control} name="rates.cappsOverageFee" render={({ field }) => (
              <FormItem><FormLabel>CAPPS Overage Fee ($/mi)</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl><FormMessage /></FormItem>
            )}/>
          </CardContent>
        </Card>
        
        <div className="flex justify-end">
            <Button type="submit">
                <Save className="mr-2 h-4 w-4" /> Save Configuration
            </Button>
        </div>
      </form>
    </Form>
  );
}
