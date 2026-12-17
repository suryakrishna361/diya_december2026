import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useRoute } from "wouter";
import { ArrowLeft, Check, ChevronDown, ChevronRight, ChevronsUpDown, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { createProduct, fetchProduct, updateProduct } from "@/services/product";
import { suggestHsn } from "@/services/hsn";
import { uploadImageUnsignedToCloudinary, validateImageFile } from "@/lib/cloudinary";
import {
  fetchCategories,
  fetchSubcategoriesByCategory,
  createCategory,
  createSubcategory,
} from "@/services/category";

type Category = {
  id: string;
  name: string;
};

type SubCategory = {
  id: string;
  name: string;
};

export default function AddProductPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [editMatch, editParams] = useRoute("/products/edit/:id");
  const productId = editMatch && editParams?.id ? editParams.id : null;

  const qs = new URLSearchParams(window.location.search);
  const presetCategoryId = qs.get("categoryId") || "";
  const presetSubcategoryId = qs.get("subcategoryId") || "";

  const [categories, setCategories] = useState<Category[]>([]);
  const [subcategories, setSubcategories] = useState<SubCategory[]>([]);

  const [categoryId, setCategoryId] = useState("");
  const [subcategoryId, setSubcategoryId] = useState("");

  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [mrp, setMrp] = useState("");
  const [stock, setStock] = useState("");
  const [imageUrl, setImageUrl] = useState<string>("");
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageUploading, setImageUploading] = useState(false);
  const [imageProgress, setImageProgress] = useState(0);
  const [imageError, setImageError] = useState<string | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(!!productId);

  // Modals
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showSubModal, setShowSubModal] = useState(false);

  const [newCategory, setNewCategory] = useState("");
  const [newSub, setNewSub] = useState("");

  const [categoryCreating, setCategoryCreating] = useState(false);
  const [subCreating, setSubCreating] = useState(false);

  const [unit, setUnit] = useState("");

  // Tax & Billing Details (optional)
  const [taxSectionOpen, setTaxSectionOpen] = useState(false);
  const [hsnCode, setHsnCode] = useState("");
  const [gstRate, setGstRate] = useState("");
  const [taxType, setTaxType] = useState<string>("TAXABLE");
  const [baseUnit, setBaseUnit] = useState("");
  const [sellingUnit, setSellingUnit] = useState("");
  const [unitsPerSelling, setUnitsPerSelling] = useState("");
  const [priceIncludesTax, setPriceIncludesTax] = useState(false);

  // HSN suggestion: stop auto-fill after user manually edits HSN
  const [userHasEditedHsn, setUserHasEditedHsn] = useState(false);
  const [hsnSuggestionText, setHsnSuggestionText] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const isAutoFillingRef = useRef(false);

  const GST_RATE_OPTIONS = useMemo(() => ["0", "5", "12", "18", "28"], []);
  const TAX_TYPE_OPTIONS = useMemo(
    () => [
      { value: "TAXABLE", label: "Taxable" },
      { value: "EXEMPT", label: "Exempt" },
      { value: "NIL_RATED", label: "Nil Rated" },
      { value: "NON_GST", label: "Non-GST" },
    ],
    []
  );

  const UNIT_OPTIONS = useMemo(
    () => ["NOS", "PCS", "BOX", "PKT", "KG", "GM", "LTR", "ML", "MTR", "FT"],
    []
  );

  const isNonTaxable = taxType !== "TAXABLE";

  useEffect(() => {
    // If user chooses a non-taxable tax type, GST is irrelevant in Diya/Tally flows.
    // Keep value numeric and prevent accidental carryover of previous GST.
    if (isNonTaxable) {
      setGstRate("0");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taxType]);

  function UnitCombobox({
    label,
    value,
    onChange,
    placeholder,
  }: {
    label: string;
    value: string;
    onChange: (next: string) => void;
    placeholder: string;
  }) {
    const [open, setOpen] = useState(false);
    const [inputVal, setInputVal] = useState("");

    // Options shown: predefined list + any custom value already saved (e.g. imported from Tally)
    const customOption = value && !UNIT_OPTIONS.includes(value.toUpperCase()) ? value.toUpperCase() : null;
    const filteredOptions = UNIT_OPTIONS.filter(u =>
      !inputVal || u.includes(inputVal.toUpperCase())
    );

    const handleSelect = (u: string) => {
      onChange(u === value ? "" : u);
      setInputVal("");
      setOpen(false);
    };

    const handleCustomEnter = () => {
      const trimmed = inputVal.trim().toUpperCase();
      if (trimmed) {
        onChange(trimmed);
        setInputVal("");
        setOpen(false);
      }
    };

    return (
      <div className="space-y-2">
        <Label>{label}</Label>
        <Popover open={open} onOpenChange={(o) => { setOpen(o); if (!o) setInputVal(""); }}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              role="combobox"
              aria-expanded={open}
              className="w-full justify-between h-11 border-gray-200"
            >
              <span className={cn("truncate", !value && "text-gray-400")}>
                {value || placeholder}
              </span>
              <ChevronsUpDown className="h-4 w-4 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
            <Command shouldFilter={false}>
              <CommandInput
                placeholder="Search or type custom unit…"
                value={inputVal}
                onValueChange={setInputVal}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleCustomEnter(); }}}
              />
              <CommandList>
                {filteredOptions.length === 0 && !inputVal && <CommandEmpty>No unit found.</CommandEmpty>}
                <CommandGroup>
                  {/* Show custom value at top if already set and not in standard list */}
                  {customOption && (
                    <CommandItem key={customOption} value={customOption} onSelect={() => handleSelect(customOption)}>
                      <Check className={cn("h-4 w-4", value === customOption ? "opacity-100" : "opacity-0")} />
                      {customOption}
                    </CommandItem>
                  )}
                  {filteredOptions.map((u) => (
                    <CommandItem key={u} value={u} onSelect={() => handleSelect(u)}>
                      <Check className={cn("h-4 w-4", value === u ? "opacity-100" : "opacity-0")} />
                      {u}
                    </CommandItem>
                  ))}
                  {/* Allow using typed value as a custom unit */}
                  {inputVal.trim() && !UNIT_OPTIONS.includes(inputVal.toUpperCase()) && (
                    <CommandItem value={inputVal.toUpperCase()} onSelect={handleCustomEnter}>
                      <Check className="h-4 w-4 opacity-0" />
                      Use "{inputVal.toUpperCase()}"
                    </CommandItem>
                  )}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </div>
    );
  }

  // Debounced HSN suggest: 600ms after name change, call API if name >= 4 chars and user has not edited HSN
  useEffect(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }

    const trimmed = name.trim();
    if (trimmed.length < 4 || userHasEditedHsn) {
      return;
    }

    debounceRef.current = setTimeout(() => {
      debounceRef.current = null;
      const controller = new AbortController();
      abortRef.current = controller;

      suggestHsn(trimmed, controller.signal)
        .then((data) => {
          if (abortRef.current !== controller) return;
          if (data.confidence !== "HIGH" && data.confidence !== "MEDIUM") return;
          if (!data.hsnCode || data.gstRate == null) return;

          isAutoFillingRef.current = true;
          setHsnCode(data.hsnCode);
          setGstRate(String(data.gstRate));
          setTaxType("TAXABLE");
          setHsnSuggestionText(
            data.description != null
              ? `Suggested: ${data.description} (GST ${data.gstRate}%)`
              : `Suggested (GST ${data.gstRate}%)`
          );
          isAutoFillingRef.current = false;
        })
        .catch(() => {
          // Silent: no alerts on API error
        })
        .finally(() => {
          if (abortRef.current === controller) abortRef.current = null;
        });
    }, 600);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (abortRef.current) abortRef.current.abort();
    };
  }, [name, userHasEditedHsn]);

  // ✅ Load categories once (and auto select if coming from tree)
  useEffect(() => {
    fetchCategories().then((cats) => {
      setCategories(cats || []);

      if (!productId && presetCategoryId) {
        setCategoryId(presetCategoryId);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId]);

  // Edit mode: load product
  useEffect(() => {
    if (!productId) {
      setInitialLoading(false);
      return;
    }
    let cancelled = false;
    setInitialLoading(true);
    fetchProduct(productId)
      .then((p: Record<string, unknown>) => {
        if (cancelled) return;
        setName(String(p.name ?? ""));
        if (p.unit) setUnit(String(p.unit));
        setPrice(p.price != null ? String(p.price) : "");
        setMrp(p.mrp != null ? String(p.mrp) : "");
        setStock(p.stock != null ? String(p.stock) : "");
        const img = p.imageUrl ? String(p.imageUrl) : "";
        setImageUrl(img);
        const cid = p.categoryId ? String(p.categoryId) : "";
        setCategoryId(cid);
        setSubcategoryId(p.subcategoryId ? String(p.subcategoryId) : "");
        if (p.hsnCode) setHsnCode(String(p.hsnCode));
        if (p.gstRate != null) setGstRate(String(p.gstRate));
        if (p.taxType) setTaxType(String(p.taxType));
        if (p.baseUnit) setBaseUnit(String(p.baseUnit));
        // Auto-open tax section if product already has tax details (e.g. imported from Tally)
        if (p.hsnCode || p.gstRate != null || p.taxType) setTaxSectionOpen(true);
        if (p.sellingUnit) setSellingUnit(String(p.sellingUnit));
        if (p.unitsPerSelling != null) setUnitsPerSelling(String(p.unitsPerSelling));
        setPriceIncludesTax(!!p.priceIncludesTax);
        setUserHasEditedHsn(!!p.hsnCode);
      })
      .catch(() => {
        if (!cancelled) {
          toast({
            title: "Could not load product",
            variant: "destructive",
          });
          setLocation("/business");
        }
      })
      .finally(() => {
        if (!cancelled) setInitialLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [productId, setLocation, toast]);

  useEffect(() => {
    return () => {
      if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    };
  }, [imagePreviewUrl]);

  // ✅ When category changes => load subcategories & auto select preset
  useEffect(() => {
    if (!categoryId) return;

    fetchSubcategoriesByCategory(categoryId)
      .then((subs) => {
        setSubcategories(subs || []);

        if (!productId && presetSubcategoryId) {
          setSubcategoryId(presetSubcategoryId);
        }
      })
      .catch(() => setSubcategories([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categoryId, productId]);

  async function handleCategoryChange(id: string) {
    setCategoryId(id);
    setSubcategoryId("");
    setSubcategories([]);

    if (!id) return;

    try {
      const data = await fetchSubcategoriesByCategory(id);
      setSubcategories(data || []);
    } catch {
      setSubcategories([]);
    }
  }

  async function handleCreateCategory() {
    if (!newCategory.trim() || categoryCreating) return;

    try {
      setCategoryCreating(true);

      const created = await createCategory(newCategory.trim());

      const updated = await fetchCategories();
      setCategories(updated || []);

      if (created?.id) {
        await handleCategoryChange(created.id);
      }

      toast({
        title: "Category Created",
        description: "Successfully added.",
        className: "bg-green-50 border-green-200 text-green-800",
      });

      setShowCategoryModal(false);
      setNewCategory("");
    } catch (err: any) {
      toast({
        title: "Failed",
        description:
          err?.response?.data?.message ||
          err?.response?.data ||
          err?.message ||
          "Something went wrong",
        variant: "destructive",
      });
    } finally {
      setCategoryCreating(false);
    }
  }

  async function handleCreateSub() {
    if (!newSub.trim() || !categoryId || subCreating) return;

    try {
      setSubCreating(true);

      const created = await createSubcategory({
        categoryId,
        name: newSub.trim(),
      });

      const updated = await fetchSubcategoriesByCategory(categoryId);
      setSubcategories(updated || []);

      if (created?.id) {
        setSubcategoryId(created.id);
      }

      toast({
        title: "Subcategory Created",
        description: "Successfully added.",
        className: "bg-green-50 border-green-200 text-green-800",
      });

      setShowSubModal(false);
      setNewSub("");
    } catch (err: any) {
      toast({
        title: "Failed",
        description:
          err?.response?.data?.message ||
          err?.response?.data ||
          err?.message ||
          "Something went wrong",
        variant: "destructive",
      });
    } finally {
      setSubCreating(false);
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!categoryId) {
      toast({
        title: "Category required",
        description: "Please select a category",
        variant: "destructive",
      });
      return;
    }

    if (!productId && !imageFile && !imageUrl.trim()) {
      toast({
        title: "Product image required",
        description: "Please upload an image for the product.",
        variant: "destructive",
      });
      imageInputRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    setLoading(true);

    try {
      let finalImageUrl = imageUrl.trim() || undefined;
      if (imageFile) {
        setImageUploading(true);
        setImageProgress(0);
        const { secureUrl } = await uploadImageUnsignedToCloudinary({
          file: imageFile,
          onProgress: (p) => setImageProgress(p),
        });
        finalImageUrl = secureUrl;
      }

      const payload: Record<string, unknown> = {
        name,
        price: Number(price),
        mrp: mrp ? Number(mrp) : undefined,
        stock: stock ? Number(stock) : 0,
        categoryId,
        subcategoryId: subcategoryId || undefined,
        imageUrl: finalImageUrl,
      };
      if (unit.trim()) payload.unit = unit.trim();
      if (hsnCode.trim()) payload.hsnCode = hsnCode.trim();
      if (gstRate !== "") payload.gstRate = Number(gstRate);
      if (taxType) payload.taxType = taxType;
      if (baseUnit.trim()) payload.baseUnit = baseUnit.trim();
      if (sellingUnit.trim()) payload.sellingUnit = sellingUnit.trim();
      if (unitsPerSelling !== "") payload.unitsPerSelling = Number(unitsPerSelling);
      if (priceIncludesTax) payload.priceIncludesTax = true;

      if (productId) {
        await updateProduct(productId, payload);
        toast({
          title: "Product updated",
          description: "Changes saved successfully.",
          className: "bg-green-50 border-green-200 text-green-800",
        });
      } else {
        await createProduct(payload);
        toast({
          title: "Product added",
          description: "Your product has been added successfully.",
          className: "bg-green-50 border-green-200 text-green-800",
        });
      }

      setLocation("/business");
    } catch (err: any) {
      toast({
        title: productId ? "Failed to update product" : "Failed to add product",
        description:
          err?.response?.data?.message ||
          err?.response?.data ||
          err?.message ||
          "Unknown error",
        variant: "destructive",
      });
    } finally {
      setImageUploading(false);
      setLoading(false);
    }
  };

  if (initialLoading) {
    return (
      <div className="min-h-screen bg-gray-50 p-6 flex items-center justify-center text-gray-500">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setLocation("/business")}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-display font-bold">
              {productId ? "Edit Product" : "Add Product"}
            </h1>
            <p className="text-sm text-gray-500">
              {productId ? "Update catalog details" : "Add a new item to your catalog"}
            </p>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Product Details</CardTitle>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-5">
              <Input
                placeholder="Product name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />

              {/* CATEGORY */}
              <div className="flex items-center gap-2">
                <select
                  className="flex-1 h-11 rounded-md border border-gray-200 px-3"
                  value={categoryId}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                  required
                >
                  <option value="">Select Category</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowCategoryModal(true)}
                >
                  + Add
                </Button>
              </div>

              {/* SUBCATEGORY */}
              <div className="flex items-center gap-2">
                <select
                  className="flex-1 h-11 rounded-md border border-gray-200 px-3"
                  value={subcategoryId}
                  onChange={(e) => setSubcategoryId(e.target.value)}
                  disabled={!subcategories.length}
                >
                  <option value="">
                    {subcategories.length ? "Select Subcategory" : "No Subcategories"}
                  </option>

                  {subcategories.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>

                <Button
                  type="button"
                  variant="outline"
                  disabled={!categoryId}
                  onClick={() => setShowSubModal(true)}
                >
                  + Add
                </Button>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <Input
                  type="number"
                  placeholder="Price"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  required
                />
                <Input
                  type="number"
                  placeholder="MRP (optional)"
                  value={mrp}
                  onChange={(e) => setMrp(e.target.value)}
                />
              </div>

              <UnitCombobox
                label="Unit"
                value={unit}
                onChange={setUnit}
                placeholder="e.g. PCS, KG, BOX"
              />

              <Input
                type="number"
                placeholder="Stock"
                min={0}
                max={9999999}
                value={stock}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === "" || (Number(v) >= 0 && Number(v) <= 9999999)) setStock(v);
                }}
              />

              {/* PRODUCT IMAGE */}
              <div className="space-y-2">
                <Label>Product image</Label>
                <div className="flex items-center gap-4 flex-wrap">
                  <div className="h-20 w-20 rounded-xl border border-gray-200 bg-gray-50 overflow-hidden flex items-center justify-center">
                    {imagePreviewUrl ? (
                      <img src={imagePreviewUrl} alt="Preview" className="h-full w-full object-cover" />
                    ) : imageUrl ? (
                      <img src={imageUrl} alt="Product" className="h-full w-full object-cover" />
                    ) : (
                      <span className="text-xs font-semibold text-gray-400">No Image</span>
                    )}
                  </div>

                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0] ?? null;
                      setImageError(null);
                      if (!f) {
                        setImageFile(null);
                        if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
                        setImagePreviewUrl(null);
                        return;
                      }
                      const err = validateImageFile(f);
                      if (err) {
                        setImageError(err);
                        setImageFile(null);
                        if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
                        setImagePreviewUrl(null);
                        return;
                      }
                      setImageFile(f);
                      if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
                      setImagePreviewUrl(URL.createObjectURL(f));
                    }}
                  />

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => imageInputRef.current?.click()}
                      disabled={loading || imageUploading}
                    >
                      {imageFile ? "Change image" : "Select image"}
                    </Button>
                    {imagePreviewUrl ? (
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => {
                          setImageFile(null);
                          if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
                          setImagePreviewUrl(null);
                        }}
                        disabled={loading || imageUploading}
                      >
                        Clear
                      </Button>
                    ) : null}
                  </div>
                </div>
                {imageUploading ? (
                  <p className="text-xs text-gray-500">
                    Uploading{imageProgress ? ` (${imageProgress}%)` : "…"}
                  </p>
                ) : (
                  <p className="text-xs text-gray-500">
                    JPG / PNG / WEBP up to 5MB.
                  </p>
                )}
                {imageError ? <p className="text-xs text-red-600">{imageError}</p> : null}
              </div>

              <Collapsible open={taxSectionOpen} onOpenChange={setTaxSectionOpen}>
                <CollapsibleTrigger asChild>
                  <button
                    type="button"
                    className="flex items-center gap-2 w-full py-2 text-left font-medium text-gray-700 hover:text-gray-900"
                  >
                    {taxSectionOpen ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronRight className="h-4 w-4" />
                    )}
                    Tax & Billing Details
                  </button>
                </CollapsibleTrigger>
                <CollapsibleContent className="space-y-4 pt-2">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>HSN Code</Label>
                      <Input
                        placeholder="Max 8 characters"
                        value={hsnCode}
                        onChange={(e) => {
                          const val = e.target.value.slice(0, 8);
                          setHsnCode(val);
                          if (!isAutoFillingRef.current) {
                            setUserHasEditedHsn(true);
                            setHsnSuggestionText(null);
                          }
                        }}
                        maxLength={8}
                      />
                      {hsnSuggestionText && (
                        <p className="text-xs text-gray-500">{hsnSuggestionText}</p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label>GST Rate</Label>
                      <Select
                        value={gstRate === "" ? undefined : String(gstRate)}
                        onValueChange={(v) => setGstRate(v)}
                        disabled={isNonTaxable}
                      >
                        <SelectTrigger className="h-11 border-gray-200">
                          <SelectValue placeholder={isNonTaxable ? "Disabled" : "Select GST"} />
                        </SelectTrigger>
                        <SelectContent>
                          {GST_RATE_OPTIONS.map((v) => (
                            <SelectItem key={v} value={v}>
                              {v}%
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {isNonTaxable && (
                        <p className="text-xs text-gray-500">
                          GST is disabled for non-taxable items.
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Tax Type</Label>
                    <Select value={taxType} onValueChange={(v) => setTaxType(v)}>
                      <SelectTrigger className="h-11 border-gray-200">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {TAX_TYPE_OPTIONS.map((t) => (
                          <SelectItem key={t.value} value={t.value}>
                            {t.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <UnitCombobox
                      label="Base Unit"
                      value={baseUnit}
                      onChange={setBaseUnit}
                      placeholder="Select (optional)"
                    />
                    <UnitCombobox
                      label="Selling Unit"
                      value={sellingUnit}
                      onChange={setSellingUnit}
                      placeholder="Select (optional)"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Units per Selling</Label>
                    <Input
                      type="number"
                      min={0}
                      placeholder="Number"
                      value={unitsPerSelling}
                      onChange={(e) => setUnitsPerSelling(e.target.value)}
                    />
                    <p className="text-xs text-gray-500">
                      {sellingUnit && baseUnit && unitsPerSelling
                        ? `1 ${sellingUnit} = ${unitsPerSelling} ${baseUnit}`
                        : "Example: 1 BOX = 20 PCS"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="priceIncludesTax"
                      checked={priceIncludesTax}
                      onChange={(e) => setPriceIncludesTax(e.target.checked)}
                      className="h-4 w-4 rounded border-gray-300"
                    />
                    <Label htmlFor="priceIncludesTax" className="font-normal cursor-pointer">
                      Price Includes Tax
                    </Label>
                  </div>
                </CollapsibleContent>
              </Collapsible>

              <div className="flex justify-end gap-3">
                <Button type="button" variant="outline" onClick={() => setLocation("/business")}>
                  Cancel
                </Button>

                <Button disabled={loading || imageUploading}>
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Saving…
                    </>
                  ) : productId ? (
                    "Save changes"
                  ) : (
                    "Add Product"
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* CATEGORY MODAL */}
      {showCategoryModal && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center">
          <div className="bg-white rounded-xl p-6 w-[400px] shadow-xl border">
            <h2 className="text-lg font-semibold mb-2">Create Category</h2>
            <p className="text-sm text-gray-500 mb-4">Add a new top-level category</p>

            <Input
              placeholder="Eg: Decorative Lights"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
            />

            <div className="flex justify-end gap-2 mt-4">
              <Button
                variant="outline"
                onClick={() => setShowCategoryModal(false)}
                disabled={categoryCreating}
              >
                Cancel
              </Button>

              <Button disabled={categoryCreating} onClick={handleCreateCategory}>
                {categoryCreating ? "Creating..." : "Create"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* SUBCATEGORY MODAL */}
      {showSubModal && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center">
          <div className="bg-white rounded-xl p-6 w-[400px] shadow-xl border">
            <h2 className="text-lg font-semibold mb-2">Create Subcategory</h2>
            <p className="text-sm text-gray-500 mb-4">Linked to selected category</p>

            <Input
              placeholder="Eg: Fairy Lights"
              value={newSub}
              onChange={(e) => setNewSub(e.target.value)}
            />

            <div className="flex justify-end gap-2 mt-4">
              <Button
                variant="outline"
                onClick={() => setShowSubModal(false)}
                disabled={subCreating}
              >
                Cancel
              </Button>

              <Button disabled={subCreating} onClick={handleCreateSub}>
                {subCreating ? "Creating..." : "Create"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
