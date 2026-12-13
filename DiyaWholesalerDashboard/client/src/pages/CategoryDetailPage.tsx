import { useEffect, useRef, useState } from "react";
import { useLocation, useRoute } from "wouter";
import { ArrowLeft, Plus, Loader2, Pencil, Trash2, Check, X, Package, ChevronDown, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { uploadImageUnsignedToCloudinary, validateImageFile } from "@/lib/cloudinary";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  fetchSubcategoriesByCategory,
  createSubcategory,
  fetchCategories,
  renameCategory,
  renameSubcategory,
  deleteSubcategory,
  deleteCategory,
} from "@/services/category";
import { fetchProducts, deleteProduct } from "@/services/product";

type SubCategory = { id: string; name: string; imageUrl?: string | null };
type Category = { id: string; name: string; imageUrl?: string | null };
type Product = {
  id: string;
  name: string;
  sku?: string;
  price: number;
  stock: number;
  isActive: boolean;
  subcategoryId?: string | null;
  categoryId?: string | null;
};

export default function CategoryDetailPage() {
  const [, setLocation] = useLocation();
  const [, params] = useRoute("/categories/:categoryId");
  const categoryId = params?.categoryId;
  const { toast } = useToast();

  const [category, setCategory] = useState<Category | null>(null);
  const [subcategories, setSubcategories] = useState<SubCategory[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingPage, setLoadingPage] = useState(true);
  const [loading, setLoading] = useState(false);
  const [newSubName, setNewSubName] = useState("");
  const [expandedSubs, setExpandedSubs] = useState<Record<string, boolean>>({});

  // Category image
  const [catImageUploading, setCatImageUploading] = useState(false);
  const [catImageProgress, setCatImageProgress] = useState(0);
  const catFileRef = useRef<HTMLInputElement | null>(null);

  // Subcategory image
  const [subImageUploadingId, setSubImageUploadingId] = useState<string | null>(null);
  const [subImageProgress, setSubImageProgress] = useState(0);

  // Subcategory rename
  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [editingSubName, setEditingSubName] = useState("");
  const [renamingSubId, setRenamingSubId] = useState<string | null>(null);

  // Delete confirmations
  const [deleteCatDialog, setDeleteCatDialog] = useState(false);
  const [deletingCat, setDeletingCat] = useState(false);
  const [deleteSubTarget, setDeleteSubTarget] = useState<SubCategory | null>(null);
  const [deletingSubId, setDeletingSubId] = useState<string | null>(null);

  // Product delete
  const [deleteProductTarget, setDeleteProductTarget] = useState<Product | null>(null);
  const [deletingProductId, setDeletingProductId] = useState<string | null>(null);

  async function load() {
    try {
      setLoadingPage(true);
      const [allCats, subs, prods] = await Promise.all([
        fetchCategories(),
        fetchSubcategoriesByCategory(categoryId!),
        fetchProducts(0, 200, "", categoryId, undefined),
      ]);
      setCategory(allCats.find((c: Category) => c.id === categoryId) || null);
      setSubcategories(Array.isArray(subs) ? subs : []);
      setProducts((prods?.content || []) as Product[]);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingPage(false);
    }
  }

  useEffect(() => {
    if (categoryId) load();
  }, [categoryId]);

  // ── derived ──────────────────────────────────────────────────────────────
  const directProducts = products.filter(p => !p.subcategoryId);
  const productsBySubcat = products.reduce<Record<string, Product[]>>((acc, p) => {
    if (p.subcategoryId) {
      acc[p.subcategoryId] = [...(acc[p.subcategoryId] || []), p];
    }
    return acc;
  }, {});
  const totalProductCount = products.length;

  // ── category image ────────────────────────────────────────────────────────
  async function uploadCategoryImage(file: File) {
    if (!category) return;
    const err = validateImageFile(file);
    if (err) { toast({ title: "Invalid image", description: err, variant: "destructive" }); return; }
    setCatImageUploading(true); setCatImageProgress(0);
    try {
      const { secureUrl } = await uploadImageUnsignedToCloudinary({ file, onProgress: p => setCatImageProgress(p) });
      await renameCategory(category.id, category.name, secureUrl);
      toast({ title: "Category image updated", className: "bg-green-50 border-green-200 text-green-800" });
      await load();
    } catch (e: any) {
      toast({ title: "Upload failed", description: e?.message, variant: "destructive" });
    } finally { setCatImageUploading(false); }
  }

  // ── subcategory image ─────────────────────────────────────────────────────
  async function uploadSubcategoryImage(sub: SubCategory, file: File) {
    const err = validateImageFile(file);
    if (err) { toast({ title: "Invalid image", description: err, variant: "destructive" }); return; }
    setSubImageUploadingId(sub.id); setSubImageProgress(0);
    try {
      const { secureUrl } = await uploadImageUnsignedToCloudinary({ file, onProgress: p => setSubImageProgress(p) });
      await renameSubcategory(sub.id, sub.name, secureUrl);
      toast({ title: "Subcategory image updated", className: "bg-green-50 border-green-200 text-green-800" });
      await load();
    } catch (e: any) {
      toast({ title: "Upload failed", description: e?.message, variant: "destructive" });
    } finally { setSubImageUploadingId(null); }
  }

  // ── subcategory rename ────────────────────────────────────────────────────
  async function handleRenameSubcategory(sub: SubCategory) {
    const trimmed = editingSubName.trim();
    if (!trimmed || trimmed === sub.name) { setEditingSubId(null); return; }
    setRenamingSubId(sub.id);
    try {
      await renameSubcategory(sub.id, trimmed, sub.imageUrl ?? undefined);
      toast({ title: "Subcategory renamed", className: "bg-green-50 border-green-200 text-green-800" });
      setEditingSubId(null);
      await load();
    } catch (e: any) {
      toast({ title: "Rename failed", description: e?.response?.data?.message || "Please try again.", variant: "destructive" });
    } finally { setRenamingSubId(null); }
  }

  // ── subcategory delete ────────────────────────────────────────────────────
  async function confirmDeleteSubcategory() {
    if (!deleteSubTarget) return;
    setDeletingSubId(deleteSubTarget.id);
    setDeleteSubTarget(null);
    try {
      await deleteSubcategory(deleteSubTarget.id, true);
      toast({ title: "Subcategory deleted", className: "bg-green-50 border-green-200 text-green-800" });
      await load();
    } catch (e: any) {
      toast({ title: "Delete failed", description: e?.response?.data?.message || "Please try again.", variant: "destructive" });
    } finally { setDeletingSubId(null); }
  }

  // ── category delete ───────────────────────────────────────────────────────
  async function confirmDeleteCategory() {
    setDeletingCat(true);
    setDeleteCatDialog(false);
    try {
      await deleteCategory(categoryId!, true);
      toast({ title: "Category deleted", className: "bg-green-50 border-green-200 text-green-800" });
      setLocation("/categories");
    } catch (e: any) {
      toast({ title: "Delete failed", description: e?.response?.data?.message || "Please try again.", variant: "destructive" });
    } finally { setDeletingCat(false); }
  }

  // ── product delete ────────────────────────────────────────────────────────
  async function confirmDeleteProduct() {
    if (!deleteProductTarget) return;
    setDeletingProductId(deleteProductTarget.id);
    setDeleteProductTarget(null);
    try {
      await deleteProduct(deleteProductTarget.id);
      toast({ title: "Product deleted", className: "bg-green-50 border-green-200 text-green-800" });
      await load();
    } catch (e: any) {
      toast({ title: "Delete failed", description: e?.response?.data?.message || "Please try again.", variant: "destructive" });
    } finally { setDeletingProductId(null); }
  }

  // ── create subcategory ────────────────────────────────────────────────────
  async function handleCreateSub() {
    if (!newSubName.trim()) return;
    setLoading(true);
    try {
      await createSubcategory({ categoryId: categoryId!, name: newSubName.trim() });
      setNewSubName("");
      await load();
      toast({ title: "Subcategory added", className: "bg-green-50 border-green-200 text-green-800" });
    } catch (e: any) {
      toast({ title: "Failed", description: e?.response?.data?.message || "Something went wrong", variant: "destructive" });
    } finally { setLoading(false); }
  }

  if (loadingPage) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-3xl mx-auto space-y-6">

        {/* HEADER */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => setLocation("/categories")}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="text-2xl font-display font-bold">{category?.name || "Category"}</h1>
              <p className="text-sm text-gray-500">{totalProductCount} product{totalProductCount !== 1 ? "s" : ""} · {subcategories.length} subcategor{subcategories.length !== 1 ? "ies" : "y"}</p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="text-red-500 border-red-200 hover:bg-red-50 hover:text-red-700 gap-2"
            onClick={() => setDeleteCatDialog(true)}
            disabled={deletingCat}
          >
            {deletingCat ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
            Delete Category
          </Button>
        </div>

        {/* CATEGORY IMAGE */}
        {category && (
          <Card>
            <CardContent className="pt-4 flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="h-14 w-14 rounded-xl border border-gray-200 bg-gray-50 overflow-hidden flex items-center justify-center">
                  {category.imageUrl
                    ? <img src={category.imageUrl} alt={category.name} className="h-full w-full object-cover" />
                    : <span className="text-xs font-semibold text-gray-400">No Image</span>}
                </div>
                <span className="text-sm text-gray-500">
                  {catImageUploading ? `Uploading${catImageProgress ? ` (${catImageProgress}%)` : "…"}` : "Category image"}
                </span>
              </div>
              <input ref={catFileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
                onChange={e => { const f = e.target.files?.[0]; if (f) uploadCategoryImage(f); if (e.currentTarget) e.currentTarget.value = ""; }} />
              <Button type="button" variant="outline" size="sm" onClick={() => catFileRef.current?.click()} disabled={catImageUploading}>
                {category.imageUrl ? "Change image" : "Upload image"}
              </Button>
            </CardContent>
          </Card>
        )}

        {/* DIRECT PRODUCTS */}
        {directProducts.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Package className="h-4 w-4 text-gray-400" />
                Products directly in this category
                <Badge variant="secondary">{directProducts.length}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0 pb-1">
              {directProducts.map(p => (
                <ProductRow
                  key={p.id}
                  product={p}
                  onEdit={() => setLocation(`/products/edit/${p.id}`)}
                  onDelete={() => setDeleteProductTarget(p)}
                  deleting={deletingProductId === p.id}
                />
              ))}
            </CardContent>
          </Card>
        )}

        {/* SUBCATEGORIES */}
        <Card>
          <CardHeader>
            <CardTitle>Subcategories</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {!subcategories.length && (
              <p className="text-sm text-gray-500">No subcategories yet.</p>
            )}
            {subcategories.map(s => {
              const subProds = productsBySubcat[s.id] || [];
              const isExpanded = !!expandedSubs[s.id];
              return (
                <div key={s.id} className="border rounded-md bg-white overflow-hidden">
                  {/* Subcategory header row */}
                  <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-2">
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <span className="h-8 w-8 rounded-md bg-gray-100 overflow-hidden flex items-center justify-center shrink-0">
                        {s.imageUrl
                          ? <img src={s.imageUrl} alt={s.name} className="h-full w-full object-cover" />
                          : <span className="text-[10px] font-semibold text-gray-400">No img</span>}
                      </span>

                      {editingSubId === s.id ? (
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <Input value={editingSubName} onChange={e => setEditingSubName(e.target.value)}
                            className="h-8 text-sm"
                            onKeyDown={e => { if (e.key === "Enter") handleRenameSubcategory(s); if (e.key === "Escape") setEditingSubId(null); }}
                            autoFocus />
                          <Button type="button" size="icon" variant="ghost" className="h-7 w-7 text-green-600"
                            disabled={renamingSubId === s.id} onClick={() => handleRenameSubcategory(s)}>
                            {renamingSubId === s.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                          </Button>
                          <Button type="button" size="icon" variant="ghost" className="h-7 w-7 text-gray-400" onClick={() => setEditingSubId(null)}>
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-medium truncate">{s.name}</span>
                          {subProds.length > 0 && (
                            <button className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-600"
                              onClick={() => setExpandedSubs(prev => ({ ...prev, [s.id]: !prev[s.id] }))}>
                              {isExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                              {subProds.length} product{subProds.length !== 1 ? "s" : ""}
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" id={`subimg-${s.id}`}
                        onChange={e => { const f = e.target.files?.[0]; if (f) uploadSubcategoryImage(s, f); if (e.currentTarget) e.currentTarget.value = ""; }} />
                      <Button type="button" variant="outline" size="sm" disabled={subImageUploadingId === s.id}
                        onClick={() => document.getElementById(`subimg-${s.id}`)?.click()}>
                        {subImageUploadingId === s.id ? `Uploading${subImageProgress ? ` (${subImageProgress}%)` : "…"}` : s.imageUrl ? "Change image" : "Upload image"}
                      </Button>
                      {editingSubId !== s.id && (
                        <Button type="button" variant="outline" size="icon" className="h-8 w-8" title="Rename"
                          onClick={() => { setEditingSubId(s.id); setEditingSubName(s.name); }}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      <Button type="button" variant="outline" size="icon"
                        className="h-8 w-8 text-red-500 hover:text-red-700 hover:border-red-300"
                        title="Delete" disabled={deletingSubId === s.id}
                        onClick={() => setDeleteSubTarget(s)}>
                        {deletingSubId === s.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                      </Button>
                    </div>
                  </div>

                  {/* Products inside subcategory */}
                  {isExpanded && subProds.length > 0 && (
                    <div className="border-t bg-gray-50 divide-y divide-gray-100">
                      {subProds.map(p => (
                        <ProductRow
                          key={p.id}
                          product={p}
                          indent
                          onEdit={() => setLocation(`/products/edit/${p.id}`)}
                          onDelete={() => setDeleteProductTarget(p)}
                          deleting={deletingProductId === p.id}
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* CREATE SUBCATEGORY */}
        <Card>
          <CardHeader><CardTitle>Add Subcategory</CardTitle></CardHeader>
          <CardContent className="flex gap-3">
            <Input placeholder="e.g. String Lights" value={newSubName} onChange={e => setNewSubName(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") handleCreateSub(); }} />
            <Button onClick={handleCreateSub} disabled={loading}>
              {loading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Saving…</> : <><Plus className="h-4 w-4 mr-1" />Add</>}
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* DELETE CATEGORY DIALOG */}
      <AlertDialog open={deleteCatDialog} onOpenChange={setDeleteCatDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{category?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              {totalProductCount > 0
                ? `This category has ${totalProductCount} product${totalProductCount !== 1 ? "s" : ""}${subcategories.length > 0 ? ` across ${subcategories.length} subcategor${subcategories.length !== 1 ? "ies" : "y"}` : ""}. They will be removed from your catalog and hidden from retailers. Your existing orders and payment records will not be affected.`
                : subcategories.length > 0
                ? `This category has ${subcategories.length} subcategor${subcategories.length !== 1 ? "ies" : "y"} with no products. The subcategories will also be deleted.`
                : "This category is empty. It will be permanently deleted."}
              {" "}This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-red-600 hover:bg-red-700 text-white" onClick={confirmDeleteCategory}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* DELETE SUBCATEGORY DIALOG */}
      <AlertDialog open={!!deleteSubTarget} onOpenChange={open => { if (!open) setDeleteSubTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{deleteSubTarget?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              {(() => {
                const count = deleteSubTarget ? (productsBySubcat[deleteSubTarget.id] || []).length : 0;
                return count > 0
                  ? `This subcategory has ${count} product${count !== 1 ? "s" : ""}. They will be removed from your catalog and hidden from retailers. Your existing orders and payment records will not be affected. This cannot be undone.`
                  : "This subcategory is empty. It will be permanently deleted.";
              })()}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-red-600 hover:bg-red-700 text-white" onClick={confirmDeleteSubcategory}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* DELETE PRODUCT DIALOG */}
      <AlertDialog open={!!deleteProductTarget} onOpenChange={open => { if (!open) setDeleteProductTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{deleteProductTarget?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              This product will be removed from your catalog. Any orders or invoices that include it will remain intact.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-red-600 hover:bg-red-700 text-white" onClick={confirmDeleteProduct}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ── ProductRow sub-component ─────────────────────────────────────────────────
function ProductRow({
  product, indent, onEdit, onDelete, deleting,
}: {
  product: Product;
  indent?: boolean;
  onEdit: () => void;
  onDelete: () => void;
  deleting: boolean;
}) {
  return (
    <div className={`flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-gray-50 ${indent ? "pl-8" : ""}`}>
      <div className="flex items-center gap-2 min-w-0">
        <Package className="h-3.5 w-3.5 text-gray-300 shrink-0" />
        <span className="text-sm font-medium text-gray-800 truncate">{product.name}</span>
        {product.sku && <span className="text-xs text-gray-400 shrink-0">{product.sku}</span>}
      </div>
      <div className="flex items-center gap-3 shrink-0">
        <span className="text-xs text-gray-500">₹{product.price}</span>
        <span className="text-xs text-gray-400">{product.stock} units</span>
        <Button type="button" variant="outline" size="icon" className="h-7 w-7" title="Edit" onClick={onEdit}>
          <Pencil className="h-3 w-3" />
        </Button>
        <Button type="button" variant="outline" size="icon"
          className="h-7 w-7 text-red-500 hover:text-red-700 hover:border-red-300"
          title="Delete" disabled={deleting} onClick={onDelete}>
          {deleting ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}
        </Button>
      </div>
    </div>
  );
}
