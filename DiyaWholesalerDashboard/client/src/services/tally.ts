import api from "@/lib/axios";

export interface TallyPingResponse {
  connected: boolean;
  companyName?: string;
  errorMessage?: string;
}

export interface TallySettingsDTO {
  salesLedgerName: string;
  cashLedgerName: string;
  upiLedgerName: string;
  neftLedgerName: string | null;
  sundryDebtorsGroup: string;
  /** Production Tally URL (e.g. https://abc.ngrok.io). Empty = use localhost:9000. */
  tallyUrl?: string | null;
}

export interface TallyStockItemDTO {
  name: string;
  parent: string | null;
  baseUnit: string | null;
  hsnCode: string | null;
  gstRate: number | null;
  rate: number | null;
  closingBalance: string | null;
}

export interface TallyPartyDTO {
  name: string;
  mailingName: string | null;
  address: string | null;
  phone: string | null;
  gstin: string | null;
  closingBalance: string | null;
}

export async function tallyPing(): Promise<TallyPingResponse> {
  const res = await api.get<TallyPingResponse>("/tally/ping");
  return res.data;
}

/**
 * Ping Tally via the bridge (production-safe method).
 * Creates a TALLY_PING job, waits for bridge to execute it.
 */
export async function tallyPingViaBridge(): Promise<TallyPingResponse> {
  try {
    const job = await createTallyJob("TALLY_PING");
    const completed = await pollJob(job.id, 30000); // 30 second timeout

    if (completed.status === "COMPLETED" && completed.resultData) {
      return completed.resultData as TallyPingResponse;
    } else if (completed.status === "EXPIRED") {
      return {
        connected: false,
        errorMessage: "Bridge did not respond. Make sure DIYATallyBridge.exe is running."
      };
    } else {
      return {
        connected: false,
        errorMessage: completed.errorMessage || "Could not reach Tally. Make sure Tally is open."
      };
    }
  } catch (e: any) {
    return {
      connected: false,
      errorMessage: e?.message || "Connection check failed. Is the bridge running?"
    };
  }
}

export async function getTallySettings(): Promise<TallySettingsDTO> {
  const res = await api.get<TallySettingsDTO>("/tally/settings");
  return res.data;
}

export async function saveTallySettings(payload: Partial<TallySettingsDTO>): Promise<TallySettingsDTO> {
  const res = await api.put<TallySettingsDTO>("/tally/settings", payload);
  return res.data;
}

export async function fetchTallyStockItems(): Promise<TallyStockItemDTO[]> {
  const res = await api.get<TallyStockItemDTO[]>("/tally/stock-items");
  return res.data;
}

export async function fetchTallyParties(): Promise<TallyPartyDTO[]> {
  const res = await api.get<TallyPartyDTO[]>("/tally/parties");
  return res.data;
}

// ── Import ────────────────────────────────────────────────────────────────

export interface TallyImportPreviewDTO {
  totalFound: number;
  newProducts: number;
  skippedProducts: number;
  newCategories: number;
  existingCategories: number;
  byCategory: CategoryPreview[];
}

export interface CategoryPreview {
  categoryName: string;
  isNew: boolean;
  newCount: number;
  skippedCount: number;
  products: ProductPreview[];
}

export interface ProductPreview {
  name: string;
  unit: string | null;
  hsnCode: string | null;
  gstRate: number | null;
  price: number | null;
  stock: number | null;
  alreadyExists: boolean;
}

export interface TallyImportResultDTO {
  totalFound: number;
  categoriesCreated: number;
  productsCreated: number;
  productsSkipped: number;
}

export async function previewTallyImport(): Promise<TallyImportPreviewDTO> {
  const res = await api.get<TallyImportPreviewDTO>("/tally/import/preview");
  return res.data;
}

export async function runTallyImport(): Promise<TallyImportResultDTO> {
  const res = await api.post<TallyImportResultDTO>("/tally/import/products");
  return res.data;
}

// ── Job-based API (production bridge flow) ───────────────────────────────────

export interface TallyJobDTO {
  id: string;
  jobType: string;
  status: "PENDING" | "IN_PROGRESS" | "COMPLETED" | "FAILED" | "EXPIRED";
  resultData?: any;
  errorMessage?: string;
  createdAt: string;
  expiresAt: string;
}

export async function createTallyJob(jobType: "TALLY_PREVIEW" | "TALLY_IMPORT"): Promise<TallyJobDTO> {
  const res = await api.post<TallyJobDTO>("/tally/jobs", { jobType });
  return res.data;
}

export async function getTallyJob(jobId: string): Promise<TallyJobDTO> {
  const res = await api.get<TallyJobDTO>(`/tally/jobs/${jobId}`);
  return res.data;
}

export async function getBridgeSetup(): Promise<Record<string, any>> {
  const res = await api.get<Record<string, any>>("/tally/bridge/setup");
  return res.data;
}

export async function downloadBridgeSetup(): Promise<void> {
  const res = await api.get("/tally/bridge/download", { responseType: "blob" });
  const url = URL.createObjectURL(res.data);
  const a = document.createElement("a");
  a.href = url;
  a.download = "DIYATallyBridge_setup.zip";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function pollJob(jobId: string, maxWaitMs = 90000): Promise<TallyJobDTO> {
  const start = Date.now();
  while (Date.now() - start < maxWaitMs) {
    await new Promise((r) => setTimeout(r, 3000));
    const job = await getTallyJob(jobId);
    if (["COMPLETED", "FAILED", "EXPIRED"].includes(job.status)) return job;
  }
  throw new Error("Tally Bridge did not respond in time. Is DIYATallyBridge.exe running on this computer?");
}
