import { useState } from "react";
import { useLocation } from "wouter";
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Loader2,
  ChevronDown,
  ChevronRight,
  Package,
  Tag,
  RefreshCw,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  createTallyJob,
  pollJob,
  type TallyImportPreviewDTO,
  type TallyImportResultDTO,
  type CategoryPreview,
} from "@/services/tally";

type Step = "idle" | "waiting_bridge" | "preview_ready" | "importing" | "done" | "error";

export default function TallyImportPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const [step, setStep] = useState<Step>("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [preview, setPreview] = useState<TallyImportPreviewDTO | null>(null);
  const [result, setResult] = useState<TallyImportResultDTO | null>(null);
  const [expandedCats, setExpandedCats] = useState<Record<string, boolean>>({});

  const handlePreview = async () => {
    setStep("waiting_bridge");
    setErrorMsg("");
    try {
      const job = await createTallyJob("TALLY_PREVIEW");
      const completed = await pollJob(job.id);
      if (completed.status === "COMPLETED") {
        const data = completed.resultData as TallyImportPreviewDTO;
        if (!data || data.totalFound === 0) {
          setErrorMsg("Tally returned 0 stock items. Make sure your Tally company has products entered.");
          setStep("error");
          return;
        }
        setPreview(data);
        setStep("preview_ready");
      } else if (completed.status === "EXPIRED") {
        setErrorMsg("Tally Bridge did not respond. Make sure DIYATallyBridge.exe is running on this computer.");
        setStep("error");
      } else {
        setErrorMsg(completed.errorMessage || "Could not read from Tally. Is Tally open with a company loaded?");
        setStep("error");
      }
    } catch (e: any) {
      setErrorMsg(e?.message || "Could not connect. Check that DIYATallyBridge.exe is running.");
      setStep("error");
    }
  };

  const handleImport = async () => {
    setStep("importing");
    try {
      const job = await createTallyJob("TALLY_IMPORT");
      const completed = await pollJob(job.id);
      if (completed.status === "COMPLETED") {
        setResult(completed.resultData as TallyImportResultDTO);
        setStep("done");
      } else {
        toast({
          title: "Import failed",
          description: completed.errorMessage || "Something went wrong.",
          variant: "destructive",
        });
        setStep("preview_ready");
      }
    } catch (e: any) {
      toast({
        title: "Import failed",
        description: e?.message || "Something went wrong.",
        variant: "destructive",
      });
      setStep("preview_ready");
    }
  };

  const toggleCat = (name: string) =>
    setExpandedCats((prev) => ({ ...prev, [name]: !prev[name] }));

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => setLocation("/settings")}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-display font-bold text-gray-900">Import from Tally</h1>
          <p className="text-sm text-gray-500">
            Import your entire product catalog from Tally in one click.
          </p>
        </div>
      </div>

      {/* How it works */}
      {step === "idle" && (
        <Card className="bg-blue-50 border-blue-200">
          <CardContent className="pt-6 space-y-3">
            <p className="text-sm font-medium text-blue-900">What will happen:</p>
            <ul className="text-sm text-blue-800 space-y-1.5 list-disc list-inside">
              <li>DIYA reads all stock items from your open Tally company</li>
              <li>Tally stock groups become DIYA categories automatically</li>
              <li>Products land inside their category — no manual sorting needed</li>
              <li>Products with no group go to <span className="font-medium">Uncategorized</span></li>
              <li>Products already in DIYA (same name) are skipped — no duplicates</li>
            </ul>
            <p className="text-xs text-blue-700 pt-1">
              Make sure <strong>DIYATallyBridge.exe</strong> is running and Tally is open before clicking preview.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Loading / waiting for bridge */}
      {(step === "waiting_bridge" || step === "importing") && (
        <Card>
          <CardContent className="pt-8 pb-8 flex flex-col items-center gap-4 text-center">
            <Loader2 className="h-10 w-10 animate-spin text-primary" />
            <div>
              <p className="font-medium text-gray-900">
                {step === "waiting_bridge" ? "Waiting for Tally Bridge…" : "Importing products…"}
              </p>
              <p className="text-sm text-gray-500 mt-1">
                {step === "waiting_bridge"
                  ? "Bridge is reading your stock items from Tally. This takes a few seconds."
                  : "Creating categories and products in DIYA. This may take a moment."}
              </p>
              {step === "waiting_bridge" && (
                <p className="text-xs text-gray-400 mt-2">
                  Make sure DIYATallyBridge.exe is running and Tally is open.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Error */}
      {step === "error" && (
        <Card className="border-red-200">
          <CardContent className="pt-6 space-y-4">
            <div className="flex items-start gap-3 text-red-700">
              <XCircle className="h-5 w-5 shrink-0 mt-0.5" />
              <p className="text-sm font-medium">{errorMsg}</p>
            </div>
            <Button variant="outline" className="gap-2" onClick={() => setStep("idle")}>
              <RefreshCw className="h-4 w-4" /> Try Again
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Preview ready */}
      {step === "preview_ready" && preview && (
        <>
          {/* Summary bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <StatCard label="Found in Tally" value={preview.totalFound} color="gray" />
            <StatCard label="New products" value={preview.newProducts} color="green" />
            <StatCard label="New categories" value={preview.newCategories} color="blue" />
            <StatCard label="Already in DIYA" value={preview.skippedProducts} color="amber" />
          </div>

          {preview.newProducts === 0 ? (
            <Card className="border-amber-200 bg-amber-50">
              <CardContent className="pt-6">
                <p className="text-sm text-amber-800 font-medium">
                  All {preview.totalFound} products from Tally already exist in DIYA. Nothing to import.
                </p>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Category breakdown */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Category Breakdown</CardTitle>
                  <CardDescription>
                    Click a category to see the products inside.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 p-0 pb-2">
                  {preview.byCategory.map((cat) => (
                    <CategoryRow
                      key={cat.categoryName}
                      cat={cat}
                      expanded={!!expandedCats[cat.categoryName]}
                      onToggle={() => toggleCat(cat.categoryName)}
                    />
                  ))}
                </CardContent>
              </Card>

              {/* Import button */}
              <div className="flex items-center justify-between bg-white border rounded-xl p-4 shadow-sm">
                <div>
                  <p className="font-semibold text-gray-900">
                    Import {preview.newProducts} products into DIYA
                  </p>
                  <p className="text-sm text-gray-500">
                    {preview.newCategories > 0
                      ? `Creates ${preview.newCategories} new categories.`
                      : "No new categories needed."}{" "}
                    {preview.skippedProducts > 0
                      ? `${preview.skippedProducts} duplicate(s) will be skipped.`
                      : ""}
                  </p>
                </div>
                <Button
                  className="bg-primary hover:bg-primary/90 text-white gap-2 shrink-0"
                  onClick={handleImport}
                >
                  Import Now <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </>
          )}
        </>
      )}

      {/* Done */}
      {step === "done" && result && (
        <Card className="border-green-200 bg-green-50">
          <CardContent className="pt-6 space-y-4">
            <div className="flex items-start gap-3 text-green-800">
              <CheckCircle2 className="h-6 w-6 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-green-900 text-lg">Import Complete!</p>
                <ul className="text-sm mt-2 space-y-1">
                  <li>✓ <span className="font-medium">{result.productsCreated}</span> products added to DIYA</li>
                  <li>✓ <span className="font-medium">{result.categoriesCreated}</span> categories created</li>
                  {result.productsSkipped > 0 && (
                    <li className="text-green-700">· {result.productsSkipped} duplicates skipped</li>
                  )}
                </ul>
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <Button
                className="bg-primary hover:bg-primary/90 text-white gap-2"
                onClick={() => setLocation("/business")}
              >
                <Package className="h-4 w-4" /> View My Products
              </Button>
              <Button variant="outline" onClick={() => setLocation("/settings")}>
                Back to Settings
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* CTA button for idle/error states */}
      {(step === "idle" || step === "error") && (
        <Button
          className="bg-primary hover:bg-primary/90 text-white gap-2"
          onClick={handlePreview}
          disabled={step === "waiting_bridge"}
        >
          <RefreshCw className="h-4 w-4" />
          {step === "error" ? "Retry Preview" : "Preview Import"}
        </Button>
      )}
    </div>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────

function StatCard({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: "gray" | "green" | "blue" | "amber";
}) {
  const colors = {
    gray: "bg-gray-50 border-gray-200 text-gray-700",
    green: "bg-green-50 border-green-200 text-green-700",
    blue: "bg-blue-50 border-blue-200 text-blue-700",
    amber: "bg-amber-50 border-amber-200 text-amber-700",
  };
  return (
    <div className={`rounded-xl border p-4 ${colors[color]}`}>
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-xs mt-0.5 font-medium">{label}</p>
    </div>
  );
}

function CategoryRow({
  cat,
  expanded,
  onToggle,
}: {
  cat: CategoryPreview;
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="border-b last:border-b-0">
      <button
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-50 text-left"
        onClick={onToggle}
      >
        <div className="flex items-center gap-3 min-w-0">
          {expanded ? (
            <ChevronDown className="h-4 w-4 text-gray-400 shrink-0" />
          ) : (
            <ChevronRight className="h-4 w-4 text-gray-400 shrink-0" />
          )}
          <span className="font-medium text-sm text-gray-900 truncate">{cat.categoryName}</span>
          {cat.isNew && (
            <Badge className="bg-blue-100 text-blue-700 border-0 text-xs shrink-0">New</Badge>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0 ml-3">
          {cat.newCount > 0 && (
            <span className="text-xs font-medium text-green-600 bg-green-50 rounded-full px-2 py-0.5">
              +{cat.newCount}
            </span>
          )}
          {cat.skippedCount > 0 && (
            <span className="text-xs text-gray-400">{cat.skippedCount} skip</span>
          )}
        </div>
      </button>

      {expanded && (
        <div className="bg-gray-50 border-t divide-y divide-gray-100">
          {cat.products.map((p) => (
            <div
              key={p.name}
              className={`flex items-center justify-between px-6 py-2 ${
                p.alreadyExists ? "opacity-50" : ""
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Package className="h-3.5 w-3.5 text-gray-400 shrink-0" />
                <span className="text-sm text-gray-800 truncate">{p.name}</span>
                {p.alreadyExists && (
                  <span className="text-xs text-gray-400 shrink-0">already in DIYA</span>
                )}
              </div>
              <div className="flex items-center gap-3 shrink-0 ml-3 text-xs text-gray-500">
                {p.unit && <span>{p.unit}</span>}
                {p.hsnCode && (
                  <span className="flex items-center gap-1">
                    <Tag className="h-3 w-3" />{p.hsnCode}
                  </span>
                )}
                {p.gstRate != null && <span>{p.gstRate}% GST</span>}
                {p.price != null && <span>₹{p.price}</span>}
                {p.stock != null && <span>{p.stock} units</span>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
