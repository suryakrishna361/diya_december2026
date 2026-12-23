import { useState } from "react";
import { Download, FileSpreadsheet, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { downloadGstr1 } from "@/services/invoice";

const MONTHS = [
  { value: 1, label: "January" },
  { value: 2, label: "February" },
  { value: 3, label: "March" },
  { value: 4, label: "April" },
  { value: 5, label: "May" },
  { value: 6, label: "June" },
  { value: 7, label: "July" },
  { value: 8, label: "August" },
  { value: 9, label: "September" },
  { value: 10, label: "October" },
  { value: 11, label: "November" },
  { value: 12, label: "December" },
];

function currentFinancialYears(): number[] {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const fyStart = month >= 4 ? year : year - 1;
  // Show current FY and previous FY
  return [fyStart, fyStart - 1];
}

export default function Gstr1Page() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const years = currentFinancialYears().flatMap((fy) => [fy, fy + 1]).filter(
    (y, i, arr) => arr.indexOf(y) === i
  ).sort((a, b) => b - a);

  async function handleDownload() {
    setLoading(true);
    try {
      await downloadGstr1(month, year);
      toast({
        title: "GSTR-1 downloaded",
        description: `${MONTHS.find((m) => m.value === month)?.label} ${year} report saved.`,
        className: "bg-green-50 border-green-200 text-green-800",
      });
    } catch (e: any) {
      toast({
        title: "Download failed",
        description: e?.message || "Could not generate GSTR-1 report.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }

  const monthLabel = MONTHS.find((m) => m.value === month)?.label ?? "";

  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">GSTR-1 Report</h1>
        <p className="text-sm text-gray-500 mt-1">
          Download your monthly B2B invoice data and HSN summary as an Excel file.
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4 text-primary" />
            Select Period
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="block text-xs font-medium text-gray-600 mb-1">Month</label>
              <select
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary/30"
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
              >
                {MONTHS.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </div>
            <div className="flex-1">
              <label className="block text-xs font-medium text-gray-600 mb-1">Year</label>
              <select
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary/30"
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
              >
                {years.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>
          </div>

          <Button
            className="w-full gap-2"
            onClick={handleDownload}
            disabled={loading}
          >
            <Download className="h-4 w-4" />
            {loading ? "Generating…" : `Download GSTR-1 — ${monthLabel} ${year}`}
          </Button>
        </CardContent>
      </Card>

      <Card className="bg-blue-50 border-blue-100">
        <CardContent className="pt-4">
          <div className="flex gap-3">
            <Info className="h-4 w-4 text-blue-500 shrink-0 mt-0.5" />
            <div className="text-sm text-blue-800 space-y-1">
              <p className="font-medium">What's in the Excel file?</p>
              <ul className="list-disc list-inside text-blue-700 space-y-0.5 text-xs">
                <li><strong>Sheet 1 — B2B Invoices (Table 4):</strong> One row per invoice with customer GSTIN, place of supply, taxable value, CGST, SGST, IGST.</li>
                <li><strong>Sheet 2 — HSN Summary (Table 12):</strong> Aggregated totals by HSN code — quantity, taxable value, and tax breakdown.</li>
              </ul>
              <p className="text-xs text-blue-600 pt-1">
                Share this file with your CA or use it to fill the GSTR-1 on the GST portal.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
