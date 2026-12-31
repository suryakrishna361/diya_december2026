import { useState, useEffect, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchProducts } from "@/services/product";
import { searchRetailers, type RetailerSearchResult } from "@/services/retailer";
import {
  createOrder,
  fetchRecentlyOrderedItems,
  type RecentlyOrderedItem,
  fetchOrderTemplates,
  saveOrderTemplate,
  deleteOrderTemplate,
  recordTemplateUsage,
  type OrderTemplate
} from "@/services/order";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Trash2, Plus, Package, Clock, TrendingUp, Minus, Search, Zap, Save, Sparkles } from "lucide-react";
import { ProductPicker } from "@/components/orders/ProductPicker";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const MAX_QTY_PER_LINE = 100000;

type CreateOrderModalProps = {
  open: boolean;
  onClose: () => void;
  onCreated?: () => void;
};

type OrderItemRow = {
  productId: string;
  productLabel?: string;
  quantity: string;
};

export function CreateOrderModal({ open, onClose, onCreated }: CreateOrderModalProps) {
  const [retailerId, setRetailerId] = useState("");
  const [retailerSearch, setRetailerSearch] = useState("");
  const [retailerResults, setRetailerResults] = useState<RetailerSearchResult[]>([]);
  const [retailerLoading, setRetailerLoading] = useState(false);
  const [selectedRetailer, setSelectedRetailer] = useState<RetailerSearchResult | null>(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const retailerInputRef = useRef<HTMLInputElement | null>(null);
  const retailerDropdownRef = useRef<HTMLDivElement | null>(null);
  const [items, setItems] = useState<OrderItemRow[]>([{ productId: "", productLabel: "", quantity: "" }]);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [recentItemsSearchQuery, setRecentItemsSearchQuery] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // If UI shows a selected retailer, keep retailerId hydrated for submit validation.
  useEffect(() => {
    if (!open) return;
    if (!retailerId && selectedRetailer?.id) {
      setRetailerId(selectedRetailer.id);
    }
  }, [open, retailerId, selectedRetailer]);

  const { data: productsData } = useQuery({
    queryKey: ["wholesaler-products-for-order"],
    queryFn: () => fetchProducts(0, 100),
    enabled: open,
  });

  // Fetch recently ordered items when retailer is selected
  const { data: recentlyOrderedItems, isLoading: recentItemsLoading } = useQuery({
    queryKey: ["recently-ordered-items", selectedRetailer?.id],
    queryFn: () => fetchRecentlyOrderedItems(selectedRetailer!.id, 10),
    enabled: open && !!selectedRetailer?.id,
  });

  // Fetch order templates when retailer is selected
  const { data: orderTemplates, isLoading: templatesLoading } = useQuery({
    queryKey: ["order-templates", selectedRetailer?.id],
    queryFn: () => fetchOrderTemplates(selectedRetailer!.id),
    enabled: open && !!selectedRetailer?.id,
  });

  const products: any[] = Array.isArray(productsData?.content) ? productsData.content : (Array.isArray(productsData) ? productsData : []);

  // Filter recently ordered items based on search
  const filteredRecentItems = recentlyOrderedItems?.filter((item) => {
    if (!recentItemsSearchQuery.trim()) return true;
    const query = recentItemsSearchQuery.toLowerCase();
    return (
      item.productName.toLowerCase().includes(query) ||
      item.categoryName?.toLowerCase().includes(query) ||
      item.subcategoryName?.toLowerCase().includes(query) ||
      item.productSku?.toLowerCase().includes(query)
    );
  }) || [];

  const getAvailableForProduct = (productId: string): number | null => {
    if (!productId) return null;
    const p = products.find((x: any) => String(x?.id) === String(productId));
    if (!p) return null;
    const stock = Number(p?.stock ?? 0);
    const reserved = Number(p?.reservedStock ?? p?.reserved_stock ?? 0);
    if (Number.isNaN(stock) || Number.isNaN(reserved)) return null;
    return Math.max(0, stock - reserved);
  };

  // Debounced retailer search
  useEffect(() => {
    let active = true;
    const q = retailerSearch.trim();
    if (!isDropdownOpen && !q) return;
    setRetailerLoading(true);
    const handle = setTimeout(async () => {
      try {
        const res = await searchRetailers(q);
        if (!active) return;
        setRetailerResults(res);
      } catch {
        if (!active) return;
        setRetailerResults([]);
      } finally {
        if (active) setRetailerLoading(false);
      }
    }, 250);
    return () => {
      active = false;
      clearTimeout(handle);
    };
  }, [retailerSearch, isDropdownOpen]);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      const inputEl = retailerInputRef.current;
      const dropdownEl = retailerDropdownRef.current;
      if (!inputEl && !dropdownEl) return;
      if (
        inputEl &&
        inputEl.contains(e.target as Node)
      ) {
        return;
      }
      if (dropdownEl && dropdownEl.contains(e.target as Node)) {
        return;
      }
      setIsDropdownOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+Enter to submit
      if (e.ctrlKey && e.key === "Enter") {
        e.preventDefault();
        const form = document.querySelector('form[data-create-order-form]') as HTMLFormElement;
        if (form && !saving) {
          form.requestSubmit();
        }
      }

      // Ctrl+N to add new product row
      if (e.ctrlKey && e.key === "n") {
        e.preventDefault();
        handleAddRow();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, saving]);

  const handleRetailerSelect = (r: RetailerSearchResult) => {
    setRetailerId(r.id);
    setSelectedRetailer(r);
    setRetailerSearch(r.name);
    setRetailerResults([]);
    setIsDropdownOpen(false);
  };

  const handleAddRow = () => {
    setItems((prev) => [...prev, { productId: "", quantity: "" }]);
  };

  const handleRemoveRow = (index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const adjustQuantity = (index: number, delta: number) => {
    setItems((prev) =>
      prev.map((r, i) => {
        if (i !== index) return r;
        const currentQty = Number(r.quantity) || 0;
        const newQty = Math.max(0, Math.min(MAX_QTY_PER_LINE, currentQty + delta));
        return { ...r, quantity: newQty > 0 ? String(newQty) : "" };
      })
    );
  };

  const setQuantity = (index: number, qty: number) => {
    setItems((prev) =>
      prev.map((r, i) => {
        if (i !== index) return r;
        const newQty = Math.max(0, Math.min(MAX_QTY_PER_LINE, qty));
        return { ...r, quantity: newQty > 0 ? String(newQty) : "" };
      })
    );
  };

  const handleLoadTemplate = async (template: OrderTemplate) => {
    // Clear existing items
    const templateItems: OrderItemRow[] = template.items.map(item => ({
      productId: item.productId,
      productLabel: item.productName,
      quantity: String(item.quantity),
    }));

    setItems(templateItems);

    // Record template usage if it has an ID (manual template)
    if (template.id) {
      try {
        await recordTemplateUsage(template.id);
        queryClient.invalidateQueries({ queryKey: ["order-templates", selectedRetailer?.id] });
      } catch (err) {
        // Ignore errors in tracking
      }
    }

    toast({
      title: "Template loaded",
      description: `Loaded "${template.name}" with ${template.items.length} products`,
    });
  };

  const handleSaveAsTemplate = async () => {
    if (!selectedRetailer) return;

    const validItems = items.filter(i => i.productId && i.quantity);
    if (validItems.length === 0) {
      toast({
        title: "No items to save",
        description: "Add some products before saving as template",
        variant: "destructive",
      });
      return;
    }

    const templateName = prompt("Enter template name:");
    if (!templateName || !templateName.trim()) return;

    try {
      await saveOrderTemplate(selectedRetailer.id, {
        name: templateName.trim(),
        items: validItems.map(i => ({ productId: i.productId, quantity: Number(i.quantity) })),
      });

      queryClient.invalidateQueries({ queryKey: ["order-templates", selectedRetailer.id] });

      toast({
        title: "Template saved",
        description: `Saved "${templateName}" with ${validItems.length} products`,
      });
    } catch (err: any) {
      toast({
        title: "Failed to save template",
        description: err?.response?.data?.message || "Please try again",
        variant: "destructive",
      });
    }
  };

  const handleQuickAdd = (item: RecentlyOrderedItem) => {
    // Check if product already exists in items
    const existingIndex = items.findIndex(i => i.productId === item.productId);

    if (existingIndex >= 0) {
      // Update existing item quantity
      setItems((prev) =>
        prev.map((r, i) =>
          i === existingIndex
            ? { ...r, quantity: String(item.lastOrderedQuantity) }
            : r
        )
      );
      toast({
        title: "Quantity updated",
        description: `Updated ${item.productName} to ${item.lastOrderedQuantity} units`,
      });
    } else {
      // Add new item - replace first empty row or add new
      const firstEmptyIndex = items.findIndex(i => !i.productId);

      if (firstEmptyIndex >= 0) {
        setItems((prev) =>
          prev.map((r, i) =>
            i === firstEmptyIndex
              ? {
                  productId: item.productId,
                  productLabel: item.productName,
                  quantity: String(item.lastOrderedQuantity),
                }
              : r
          )
        );
      } else {
        setItems((prev) => [
          ...prev,
          {
            productId: item.productId,
            productLabel: item.productName,
            quantity: String(item.lastOrderedQuantity),
          },
        ]);
      }

      toast({
        title: "Product added",
        description: `Added ${item.productName} (${item.lastOrderedQuantity} units)`,
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const effectiveRetailerId = retailerId || selectedRetailer?.id || "";

    const validItems = items
      .map((row) => ({
        productId: row.productId,
        quantity: Number(row.quantity),
      }))
      .filter((row) => row.productId && row.quantity > 0);

    if (!effectiveRetailerId || validItems.length === 0) {
      toast({
        title: "Invalid input",
        description: "Please select a retailer and add at least one product with quantity.",
        variant: "destructive",
      });
      return;
    }

    const tooLarge = validItems.find((it) => !Number.isFinite(it.quantity) || it.quantity > MAX_QTY_PER_LINE);
    if (tooLarge) {
      toast({
        title: "Invalid quantity",
        description: `Quantity must be between 1 and ${MAX_QTY_PER_LINE}.`,
        variant: "destructive",
      });
      return;
    }

    const shortages = validItems
      .map((it) => {
        const avail = getAvailableForProduct(it.productId);
        if (avail == null) return null;
        return it.quantity > avail ? { productId: it.productId, requested: it.quantity, available: avail } : null;
      })
      .filter(Boolean) as Array<{ productId: string; requested: number; available: number }>;
    if (shortages.length > 0) {
      toast({
        title: "Stock shortage",
        description: "Some items exceed current stock. You can still create the order; partial stock will be reserved.",
      });
    }

    setSaving(true);
    try {
      await createOrder({
        retailerId: effectiveRetailerId,
        items: validItems,
        notes: notes.trim() || undefined,
      });

      toast({
        title: "Order created",
        description: "The order has been created successfully.",
      });

      // Refresh orders list / related views
      queryClient.invalidateQueries({ queryKey: ["khatabook-retailers"] });

      setRetailerId("");
      setRetailerSearch("");
      setSelectedRetailer(null);
      setItems([{ productId: "", quantity: "" }]);
      setNotes("");
      if (onCreated) onCreated();
      onClose();
    } catch (err: any) {
      toast({
        title: "Failed to create order",
        description: err?.response?.data?.message || "Please try again.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      // Reset state when closing
      setRetailerId("");
      setRetailerSearch("");
      setSelectedRetailer(null);
      setItems([{ productId: "", quantity: "" }]);
      setNotes("");
      onClose();
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="flex w-[calc(100vw-2rem)] max-w-[1200px] flex-col gap-0 overflow-hidden p-0 sm:w-full max-h-[min(92dvh,900px)]">
        <DialogHeader className="shrink-0 border-b border-border px-6 py-4 text-left">
          <DialogTitle className="text-xl">Create Order</DialogTitle>
        </DialogHeader>

        <div className="flex flex-1 min-h-0 overflow-hidden">
          {/* Main Content - Left Side */}
          <form onSubmit={handleSubmit} data-create-order-form className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-6 py-4 space-y-4">
            <div className="space-y-2">
              <Label className="text-base font-semibold">Retailer</Label>
              <div className="relative" ref={retailerDropdownRef}>
                <Input
                  ref={retailerInputRef}
                  placeholder="Search retailer..."
                  value={selectedRetailer ? selectedRetailer.name : retailerSearch}
                  onChange={(e) => {
                    setRetailerId("");
                    setSelectedRetailer(null);
                    setRetailerSearch(e.target.value);
                    setIsDropdownOpen(true);
                  }}
                  className="h-11 text-base"
                />
                {isDropdownOpen && (retailerLoading || retailerResults.length > 0) && (
                  <div className="absolute z-30 mt-1 max-h-80 w-full overflow-auto rounded-lg border bg-white shadow-lg">
                    {retailerLoading ? (
                      <div className="flex items-center gap-2 px-4 py-3 text-sm text-gray-500">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Searching retailers...
                      </div>
                    ) : retailerResults.length === 0 ? (
                      <div className="px-4 py-3 text-sm text-gray-500">No retailers found</div>
                    ) : (
                      retailerResults.map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          className="flex w-full flex-col items-start gap-1 px-4 py-3 text-left hover:bg-gray-50 focus:bg-gray-100 border-b last:border-b-0"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            handleRetailerSelect(r);
                          }}
                        >
                          <span className="font-semibold text-base">
                            {r.name}
                            {r.shopName && r.shopName !== r.name ? ` – ${r.shopName}` : ""}
                          </span>
                          {r.location && (
                            <span className="text-sm text-gray-500">{r.location}</span>
                          )}
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Order Templates Section */}
            {selectedRetailer && orderTemplates && orderTemplates.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-base font-semibold flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-primary" />
                    Quick Start Templates
                  </Label>
                  {items.some(i => i.productId && i.quantity) && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="gap-1 text-xs"
                      onClick={handleSaveAsTemplate}
                    >
                      <Save className="h-3 w-3" />
                      Save as Template
                    </Button>
                  )}
                </div>
                <div className="flex gap-2 overflow-x-auto pb-2">
                  {orderTemplates.map((template, idx) => (
                    <Card
                      key={idx}
                      className="shrink-0 w-56 cursor-pointer hover:shadow-md hover:border-primary/50 transition-all group"
                      onClick={() => handleLoadTemplate(template)}
                    >
                      <CardContent className="p-3 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5">
                              {template.type === "AUTO_DETECTED" ? (
                                <Zap className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                              ) : (
                                <Save className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                              )}
                              <p className="font-semibold text-sm truncate">{template.name}</p>
                            </div>
                            {template.description && (
                              <p className="text-xs text-gray-500 mt-0.5 line-clamp-1">
                                {template.description}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <Badge variant="secondary" className="text-xs">
                            {template.items.length} items
                          </Badge>
                          {template.usageCount !== undefined && template.usageCount > 0 && (
                            <span className="text-gray-500">Used {template.usageCount}×</span>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-3">
              <Label className="text-base font-semibold">Products</Label>
              <div className="rounded-lg border-2 border-gray-200 bg-gray-50/50 p-4">
                <div className="max-h-[45dvh] overflow-y-auto pr-2 space-y-4">
                {items.map((row, index) => (
                  <div key={index} className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start bg-white p-4 rounded-lg border border-gray-200">
                    <div className="lg:col-span-7 space-y-2 min-w-0">
                      <Label className="text-sm font-medium text-gray-600">Product</Label>
                      <ProductPicker
                        value={
                          row.productId
                            ? {
                                productId: row.productId,
                                productLabel:
                                  row.productLabel ||
                                  products.find((p: any) => String(p.id) === String(row.productId))?.name ||
                                  "Selected product",
                              }
                            : null
                        }
                        placeholder="Search product or category..."
                        onPick={(picked) =>
                          setItems((prev) =>
                            prev.map((r, i) =>
                              i === index
                                ? { ...r, productId: picked.productId, productLabel: picked.productLabel }
                                : r
                            )
                          )
                        }
                      />
                    </div>
                    <div className="lg:col-span-4 space-y-2">
                      <Label htmlFor={`qty-${index}`} className="text-sm font-medium text-gray-600">
                        Quantity
                      </Label>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="h-11 w-11 shrink-0"
                          onClick={() => adjustQuantity(index, -1)}
                          disabled={!row.quantity || Number(row.quantity) <= 0}
                        >
                          <Minus className="h-4 w-4" />
                        </Button>
                        <Input
                          id={`qty-${index}`}
                          type="text"
                          inputMode="numeric"
                          autoComplete="off"
                          spellCheck={false}
                          placeholder="Qty"
                          maxLength={6}
                          className="tabular-nums h-11 text-base text-center font-semibold"
                          value={row.quantity}
                          onKeyDown={(e) => {
                            if (e.key === "e" || e.key === "E" || e.key === "+" || e.key === "-" || e.key === ".") {
                              e.preventDefault();
                            }
                          }}
                          onPaste={(e) => {
                            e.preventDefault();
                            const text = e.clipboardData.getData("text") || "";
                            const digits = text.replace(/\D/g, "").slice(0, 6);
                            const n = digits ? Math.min(MAX_QTY_PER_LINE, Number(digits)) : 0;
                            setItems((prev) =>
                              prev.map((r, i) => (i === index ? { ...r, quantity: digits ? String(n) : "" } : r))
                            );
                          }}
                          onChange={(e) => {
                            const raw = e.target.value;
                            const digits = raw.replace(/\D/g, "").slice(0, 6);
                            const n = digits ? Math.min(MAX_QTY_PER_LINE, Number(digits)) : 0;
                            setItems((prev) =>
                              prev.map((r, i) => (i === index ? { ...r, quantity: digits ? String(n) : "" } : r))
                            );
                          }}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="h-11 w-11 shrink-0"
                          onClick={() => adjustQuantity(index, 1)}
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                      {row.productId && (
                        <div className="flex items-center gap-1 mt-1">
                          <span className="text-xs text-gray-500 mr-1">Quick:</span>
                          {[5, 10, 25, 50].map((preset) => (
                            <Button
                              key={preset}
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-6 px-2 text-xs font-medium text-primary hover:text-primary hover:bg-primary/10"
                              onClick={() => setQuantity(index, preset)}
                            >
                              {preset}
                            </Button>
                          ))}
                        </div>
                      )}
                      {row.productId && row.quantity ? (() => {
                        const requested = Number(row.quantity);
                        const avail = getAvailableForProduct(row.productId);
                        if (!Number.isFinite(requested) || requested <= 0 || avail == null) return null;
                        return requested > avail ? (
                          <p className="text-xs text-amber-700 mt-1">
                            Requested {requested} exceeds available stock ({avail}). You can still create the order.
                          </p>
                        ) : null;
                      })() : null}
                    </div>
                    <div className="lg:col-span-1 flex items-start lg:items-end justify-end">
                      {items.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="text-red-500 hover:text-red-600 hover:bg-red-50 h-11 w-11"
                          onClick={() => handleRemoveRow(index)}
                        >
                          <Trash2 className="h-5 w-5" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="default"
                className="gap-2"
                onClick={handleAddRow}
              >
                <Plus className="h-4 w-4" /> Add Product
              </Button>
            </div>

            <div className="space-y-2">
              <Label htmlFor="order-notes" className="text-base font-semibold">Order Notes (optional)</Label>
              <Textarea
                id="order-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                placeholder="Add any remarks for this order"
                className="text-base"
              />
            </div>

            <DialogFooter className="sticky bottom-0 border-t border-border bg-white pt-4 pb-2">
              <div className="flex items-center justify-between w-full">
                <p className="text-xs text-gray-500">
                  <kbd className="px-1.5 py-0.5 bg-gray-100 border border-gray-300 rounded text-xs">Ctrl+Enter</kbd> to submit • <kbd className="px-1.5 py-0.5 bg-gray-100 border border-gray-300 rounded text-xs">Ctrl+N</kbd> add product
                </p>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={() => handleOpenChange(false)} disabled={saving}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={saving} size="lg">
                    {saving ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Creating...
                      </>
                    ) : (
                      "Create Order"
                    )}
                  </Button>
                </div>
              </div>
            </DialogFooter>
          </form>

          {/* Recently Ordered Items - Right Sidebar */}
          {selectedRetailer && (
            <div className="w-80 border-l border-gray-200 bg-gray-50/30 overflow-y-auto p-4 space-y-3">
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-primary" />
                  <h3 className="font-semibold text-base">Recently Ordered</h3>
                </div>

                {/* Search box */}
                {recentlyOrderedItems && recentlyOrderedItems.length > 0 && (
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      placeholder="Search products..."
                      value={recentItemsSearchQuery}
                      onChange={(e) => setRecentItemsSearchQuery(e.target.value)}
                      className="pl-9 h-10 bg-white"
                    />
                  </div>
                )}
              </div>

              {recentItemsLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
                </div>
              ) : filteredRecentItems.length > 0 ? (
                <div className="space-y-2">
                  {filteredRecentItems.map((item) => {
                    const available = item.stock && item.reservedStock
                      ? Math.max(0, item.stock - item.reservedStock)
                      : item.stock || 0;

                    return (
                      <Card
                        key={item.productId}
                        className="hover:shadow-md hover:border-primary/50 transition-all cursor-pointer border-gray-200 group relative"
                        onClick={() => handleQuickAdd(item)}
                      >
                        <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Badge variant="default" className="text-xs bg-primary">
                            Click to add
                          </Badge>
                        </div>
                        <CardContent className="p-3 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <p className="font-medium text-sm leading-tight line-clamp-2">
                                {item.productName}
                              </p>
                              {item.subcategoryName && (
                                <p className="text-xs text-gray-500 mt-0.5">
                                  {item.subcategoryName}
                                </p>
                              )}
                            </div>
                            <Package className="h-4 w-4 text-gray-400 shrink-0" />
                          </div>

                          <div className="flex items-center justify-between text-xs">
                            <div className="flex items-center gap-1 text-gray-600">
                              <Clock className="h-3 w-3" />
                              <span>×{item.totalOrderCount}</span>
                            </div>
                            <Badge variant="secondary" className="text-xs">
                              Last: {item.lastOrderedQuantity}
                            </Badge>
                          </div>

                          <div className="flex items-center justify-between text-xs pt-1 border-t border-gray-100">
                            <span className="font-semibold text-primary">
                              ₹{item.unitPrice.toFixed(2)}
                            </span>
                            <span className={`font-medium ${available > 0 ? 'text-green-600' : 'text-red-600'}`}>
                              Stock: {available}
                            </span>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              ) : recentlyOrderedItems && recentlyOrderedItems.length > 0 ? (
                <div className="text-center py-8 text-sm text-gray-500">
                  <Search className="h-12 w-12 mx-auto mb-2 text-gray-300" />
                  <p>No products match your search</p>
                </div>
              ) : (
                <div className="text-center py-8 text-sm text-gray-500">
                  <Package className="h-12 w-12 mx-auto mb-2 text-gray-300" />
                  <p>No previous orders found</p>
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
