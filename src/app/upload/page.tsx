
"use client";

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { UploadCloud, FileCheck2, AlertTriangle, List, FileSpreadsheet, Download } from 'lucide-react';
import * as XLSX from 'xlsx';
import { useToast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';
import { useSchedule } from '@/contexts/schedule-context';

const REQUIRED_COLUMNS = ['Date', 'Time', 'Location', 'Check In', 'Check In Time', 'Check Out', 'Check Out Time', 'Distance from MACU'];

export default function UploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const { toast } = useToast();
  const router = useRouter();
  const { processUploadedData } = useSchedule();

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      const selectedFile = event.target.files[0];
      if (selectedFile.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' || selectedFile.type === 'application/vnd.ms-excel') {
        setFile(selectedFile);
        setValidationError(null);
      } else {
        setFile(null);
        setValidationError('Invalid file type. Please upload a .xlsx or .xls file.');
      }
    }
  };

  const handleUpload = async () => {
    if (!file) {
      setValidationError('Please select a file to upload.');
      return;
    }

    setIsUploading(true);
    setValidationError(null);

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        const workbook = XLSX.read(data, { type: 'binary', cellDates: true });
        
        const processedData = { sheets: {} as { [key: string]: any[] } };

        if (workbook.SheetNames.length === 0) {
            throw new Error("The spreadsheet is empty.");
        }

        for (const sheetName of workbook.SheetNames) {
          const worksheet = workbook.Sheets[sheetName];
          const jsonDataHeaders = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
          
          if (jsonDataHeaders.length < 2) continue; // Skip empty sheets or sheets with only headers

          const header = (jsonDataHeaders[0] as string[]).map(h => h.trim().toLowerCase());
          
          const missingColumns = REQUIRED_COLUMNS.filter(col => !header.includes(col.toLowerCase()));
          if (missingColumns.length > 0) {
            throw new Error(`Validation Error: The sheet "${sheetName}" is missing required columns: ${missingColumns.join(', ')}. Please refer to the rule book below.`);
          }

          const hasOpponentOrMeet = header.includes('opponent') || header.includes('meet');
          if (!hasOpponentOrMeet) {
            throw new Error(`Validation Error: The sheet "${sheetName}" must contain either an "Opponent" or "Meet" column.`);
          }
          
          const sheetData = XLSX.utils.sheet_to_json(worksheet, {raw: false});
          processedData.sheets[sheetName] = sheetData;
        }
        
        if (Object.keys(processedData.sheets).length === 0) {
            throw new Error("No data found in the spreadsheet. Please check the file content and format.");
        }
        
        processUploadedData(processedData);

        toast({
          title: "Upload Successful",
          description: "Your schedule has been processed and validated.",
          variant: "success",
        });
        
        router.push('/dashboard');

      } catch (error: any) {
        setValidationError(error.message || 'An unexpected error occurred during validation.');
      } finally {
        setIsUploading(false);
      }
    };

    reader.onerror = () => {
        setValidationError('Failed to read the file.');
        setIsUploading(false);
    };

    reader.readAsBinaryString(file);
  };

  const allRequiredColumns = [...REQUIRED_COLUMNS, 'Opponent / Meet'];

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      <Card>
        <CardHeader>
          <CardTitle>Upload Schedule</CardTitle>
          <CardDescription>Upload your team schedules in .xlsx format. We'll validate the file and import the data.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <label htmlFor="file-upload" className="cursor-pointer">
            <div className="flex flex-col items-center justify-center w-full p-8 border-2 border-dashed rounded-lg border-muted-foreground/30 hover:border-primary transition-colors">
              <UploadCloud className="w-12 h-12 text-muted-foreground" />
              <p className="mt-4 text-sm text-muted-foreground">
                {file ? file.name : 'Drag & drop your file here, or click to browse.'}
              </p>
              <Input id="file-upload" type="file" className="sr-only" onChange={handleFileChange} accept=".xlsx, .xls" />
            </div>
          </label>
           <div className="flex flex-col sm:flex-row gap-4">
            <Button onClick={handleUpload} disabled={isUploading || !file} className="w-full sm:w-auto flex-grow">
              {isUploading ? 'Validating...' : 'Validate & Upload'}
            </Button>
             <a href="/Schedule.xlsx" download="schedule_template.xlsx">
                <Button variant="outline" className="w-full sm:w-auto">
                  <Download className="mr-2 h-4 w-4" />
                  Download Sample Template
                </Button>
            </a>
          </div>
          
          {validationError && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Validation Failed</AlertTitle>
              <AlertDescription>{validationError}</AlertDescription>
            </Alert>
          )}
          {file && !validationError && (
              <Alert>
                <FileCheck2 className="h-4 w-4" />
                <AlertTitle>File Ready</AlertTitle>
                <AlertDescription>
                  {file.name} is ready for validation.
                </AlertDescription>
              </Alert>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>File Structure Rule Book</CardTitle>
          <CardDescription>Please ensure your Excel file follows these guidelines for a successful upload.</CardDescription>
        </CardHeader>
        <CardContent>
          <Accordion type="single" collapsible className="w-full">
            <AccordionItem value="item-1">
              <AccordionTrigger>
                <div className="flex items-center gap-2 font-medium">
                  <FileSpreadsheet className="w-5 h-5 text-primary" /> Column Naming Convention
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <p className="mb-4">Your spreadsheet must contain the following columns. The column names are case-insensitive, but must be spelled correctly:</p>
                <ul className="space-y-2 list-disc list-inside bg-muted/50 p-4 rounded-md">
                  {allRequiredColumns.map(col => <li key={col}><code className="font-mono bg-secondary px-1 py-0.5 rounded">{col.split(' / ')[0]}</code>{col.includes('/') ? <span> or <code className="font-mono bg-secondary px-1 py-0.5 rounded">{col.split(' / ')[1]}</code></span> : ''}</li>)}
                </ul>
                <p className="mt-4 text-sm text-muted-foreground">The order of columns does not matter. The sheet name will be used as the team's name. Any extra columns will be ignored by the system.</p>
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="item-2">
              <AccordionTrigger>
                <div className="flex items-center gap-2 font-medium">
                  <List className="w-5 h-5 text-primary" /> Data Format
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <ul className="space-y-3">
                  <li><strong>Date:</strong> Use formats like `MM/DD/YY` or `MM/DD/YYYY`. Time is not parsed from this column. Can be `TBA`.</li>
                  <li><strong>Time:</strong> Use formats like `HH:MM AM/PM` or `HH:MM` (24-hour). This time is used for the event start.</li>
                  <li><strong>Check In / Check Out:</strong> These columns must contain a date (e.g. `MM/DD/YYYY`).</li>
                  <li><strong>Check In Time / Check Out Time:</strong> These columns must contain a time (e.g. `HH:MM AM/PM`). The system combines the date and time parts for precise vehicle allocation.</li>
                  <li><strong>Distance from MACU:</strong> Should be a number representing the distance in miles. Do not include units like "miles".</li>
                  <li><strong>Location:</strong> If the location is "Gaulke Activity Center", "Jack Allen Field", or "Dill Field", transportation will automatically be marked as not needed.</li>
                  <li><strong>Multiple Sheets:</strong> You can have multiple sheets. The system will read and combine data from all of them, using the sheet name as the team name.</li>
                </ul>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </CardContent>
      </Card>
    </div>
  );
}
