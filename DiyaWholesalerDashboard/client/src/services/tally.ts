import api from "@/lib/axios";

export interface TallyPingResponse {
  connected: boolean;
  companyName?: string;
}

export interface TallySettingsDTO {
  salesLedgerName: string;
  cashLedgerName: string;
  upiLedgerName: string;
  neftLedgerName: string | null;
  sundryDebtorsGroup: string;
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
