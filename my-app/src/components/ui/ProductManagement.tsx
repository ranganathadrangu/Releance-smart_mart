import React, { useEffect, useState } from "react";
import { ArrowLeft, Package, Pencil, Plus, Save, ScanLine, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "./button";
import { Card } from "./card";
import { Input } from "./input";
import { Label } from "./label";
import { BarcodeScanner } from "./BarCode";
import { api } from "../../api";

export interface Product {
  _id?: string;
  barcode: string;
  name: string;
  price: number;
  stock: number;
  category?: string;
  isActive?: boolean;
}

interface ProductManagementProps {
  onBack: () => void;
}

const emptyForm = { barcode: "", name: "", price: "", stock: "", category: "" };

export function ProductManagement({ onBack }: ProductManagementProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingBarcode, setEditingBarcode] = useState<string | null>(null);
  const [formData, setFormData] = useState(emptyForm);
  const [showScanner, setShowScanner] = useState(false);

  const loadProducts = async () => {
    try {
      setLoading(true);
      const data = await api.getProducts();
      setProducts(data);
    } catch {
      toast.error("Failed to load products");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const resetForm = () => {
    setFormData(emptyForm);
    setEditingBarcode(null);
    setShowForm(false);
  };

  const startEdit = (product: Product) => {
    setEditingBarcode(product.barcode);
    setFormData({
      barcode: product.barcode,
      name: product.name,
      price: String(product.price),
      stock: String(product.stock),
      category: product.category || "",
    });
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.barcode || !formData.name || formData.price === "" || formData.stock === "") {
      toast.error("Barcode, name, price and stock are required");
      return;
    }

    const payload = {
      barcode: formData.barcode.trim(),
      name: formData.name.trim(),
      price: Number(formData.price),
      stock: Number(formData.stock),
      category: formData.category.trim(),
      isActive: true,
    };

    setSaving(true);
    try {
      if (editingBarcode) {
        await api.updateProduct(editingBarcode, payload);
        toast.success("Product updated");
      } else {
        try {
          await api.createProduct(payload);
          toast.success("Product added to database");
        } catch (createErr) {
          if (createErr instanceof Error && /already exists/i.test(createErr.message)) {
            await api.updateProduct(payload.barcode, payload);
            toast.success("Existing barcode updated with these details");
          } else {
            throw createErr;
          }
        }
      }
      resetForm();
      await loadProducts();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save product");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (barcode: string) => {
    if (!confirm(`Remove product ${barcode}?`)) return;
    try {
      await api.deleteProduct(barcode);
      toast.success("Product removed");
      await loadProducts();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not remove product");
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <Button variant="outline" size="sm" onClick={onBack} className="mb-3">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Package className="w-6 h-6" /> Product Inventory
            </h1>
            <p className="text-gray-600">Register barcodes and keep stock in sync with sales.</p>
          </div>
          <Button onClick={() => { setShowForm((v) => !v); setEditingBarcode(null); setFormData(emptyForm); }}>
            {showForm ? <X className="w-4 h-4 mr-2" /> : <Plus className="w-4 h-4 mr-2" />}
            {showForm ? "Cancel" : "Add Product"}
          </Button>
        </div>

        {showForm && (
          <Card className="p-6 mb-6">
            <h2 className="text-lg font-semibold mb-4">{editingBarcode ? "Edit Product" : "Register New Product"}</h2>
            <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label className="mb-2 block">Barcode</Label>
                <div className="flex gap-2">
                  <Input
                    value={formData.barcode}
                    onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                    disabled={!!editingBarcode}
                    placeholder="Scan or type barcode"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowScanner(true)}
                    disabled={!!editingBarcode}
                    title="Scan barcode with camera"
                  >
                    <ScanLine className="w-4 h-4 mr-2" />
                    Scan
                  </Button>
                </div>
              </div>
              <div>
                <Label className="mb-2 block">Product Name</Label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Milk"
                />
              </div>
              <div>
                <Label className="mb-2 block">Price (₹)</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={formData.price}
                  onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                  placeholder="50"
                />
              </div>
              <div>
                <Label className="mb-2 block">Stock</Label>
                <Input
                  type="number"
                  min="0"
                  step="1"
                  value={formData.stock}
                  onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
                  placeholder="50"
                />
              </div>
              <div className="md:col-span-2">
                <Label className="mb-2 block">Category (optional)</Label>
                <Input
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  placeholder="Dairy"
                />
              </div>
              <div className="md:col-span-2 flex gap-2">
                <Button type="submit" disabled={saving}>
                  <Save className="w-4 h-4 mr-2" />
                  {saving ? "Saving..." : editingBarcode ? "Update Product" : "Save Product"}
                </Button>
                <Button type="button" variant="outline" onClick={resetForm}>
                  Cancel
                </Button>
              </div>
            </form>
          </Card>
        )}

        <Card className="p-6">
          <h2 className="text-lg font-semibold mb-4">Products ({products.length})</h2>
          {loading ? (
            <p className="text-gray-500">Loading products...</p>
          ) : products.length === 0 ? (
            <p className="text-gray-500">No products yet. Add your first barcode.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left border-b">
                    <th className="py-2">Barcode</th>
                    <th className="py-2">Name</th>
                    <th className="py-2">Price</th>
                    <th className="py-2">Stock</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((product) => (
                    <tr key={product.barcode} className="border-b">
                      <td className="py-2 font-mono">{product.barcode}</td>
                      <td className="py-2">{product.name}</td>
                      <td className="py-2">₹{Number(product.price).toFixed(2)}</td>
                      <td className="py-2">
                        <span className={`px-2 py-1 rounded font-semibold ${Number(product.stock) > 0 ? "bg-green-50 text-green-700" : "bg-red-50 text-red-600"}`}>
                          {product.stock}
                        </span>
                      </td>
                      <td className="py-2">
                        <div className="flex justify-end gap-2">
                          <Button size="sm" variant="outline" onClick={() => startEdit(product)}>
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button size="sm" variant="outline" className="text-red-600" onClick={() => handleDelete(product.barcode)}>
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      {showScanner && (
        <BarcodeScanner
          onScan={(code: string) => {
            const clean = code.trim();
            setShowScanner(false);
            if (!clean || clean.includes("://")) {
              toast.error("That is not a product barcode.");
              return;
            }
            setFormData((prev) => ({ ...prev, barcode: clean }));
            toast.success("Barcode captured");
          }}
          onClose={() => setShowScanner(false)}
        />
      )}
    </div>
  );
}
