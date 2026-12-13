import React, { useState, useEffect } from "react";
import { Plus, Trash2, Edit2, Tag, Percent, Calendar, ArrowLeft, Gift, Clock } from "lucide-react";
import { toast, Toaster } from "sonner";
import { api } from "../../api";

interface Offer {
  _id?: string;
  id?: string;
  code: string;
  description: string;
  discountType: "percentage" | "fixed";
  discountValue: number;
  minPurchase: number;
  maxDiscount?: number;
  validUntil: string;
  isActive: boolean;
  usageCount: number;
}

interface ProductOfferManagementProps {
  onBack: () => void;
}

export function ProductOfferManagement({ onBack }: ProductOfferManagementProps) {
  const [offers, setOffers] = useState<Offer[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingOffer, setEditingOffer] = useState<Offer | null>(null);
  const [formData, setFormData] = useState({
    code: "",
    description: "",
    discountType: "percentage" as "percentage" | "fixed",
    discountValue: "",
    minPurchase: "",
    maxDiscount: "",
    validUntil: "",
  });

  const loadOffers = async () => {
    try {
      const data = await api.getOffers();
      setOffers(data);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load offers");
    }
  };

  useEffect(() => { loadOffers(); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.code || !formData.description || !formData.discountValue) {
      toast.error("Please fill all required fields");
      return;
    }
    const offerData = {
      code: formData.code.toUpperCase(),
      description: formData.description,
      discountType: formData.discountType,
      discountValue: parseFloat(formData.discountValue),
      minPurchase: parseFloat(formData.minPurchase) || 0,
      maxDiscount: formData.maxDiscount ? parseFloat(formData.maxDiscount) : undefined,
      validUntil: formData.validUntil,
      isActive: editingOffer ? editingOffer.isActive : true,
      usageCount: editingOffer?.usageCount || 0,
    };
    try {
      if (editingOffer?._id) {
        await api.updateOffer(editingOffer._id, offerData);
        toast.success("Offer updated!");
      } else {
        await api.createOffer(offerData);
        toast.success("New offer created!");
      }
      await loadOffers();
      resetForm();
    } catch (err: any) {
      toast.error(err.message || "Failed to save offer");
    }
  };

  const resetForm = () => {
    setFormData({ code: "", description: "", discountType: "percentage", discountValue: "", minPurchase: "", maxDiscount: "", validUntil: "" });
    setShowForm(false);
    setEditingOffer(null);
  };

  const handleEdit = (offer: Offer) => {
    setEditingOffer(offer);
    setFormData({
      code: offer.code,
      description: offer.description,
      discountType: offer.discountType,
      discountValue: String(offer.discountValue),
      minPurchase: String(offer.minPurchase ?? ""),
      maxDiscount: offer.maxDiscount?.toString() || "",
      validUntil: offer.validUntil || "",
    });
    setShowForm(true);
  };

  const handleDelete = async (id?: string) => {
    if (!id) return;
    if (window.confirm("Delete this offer?")) {
      try {
        await api.deleteOffer(id);
        toast.error("Offer removed");
        await loadOffers();
      } catch (err: any) {
        toast.error(err.message || "Delete failed");
      }
    }
  };

  const toggleActive = async (offer: Offer) => {
    if (!offer._id) return;
    try {
      await api.updateOffer(offer._id, { isActive: !offer.isActive });
      await loadOffers();
    } catch (err: any) {
      toast.error(err.message || "Update failed");
    }
  };

  const isExpired = (date: string) => date && new Date(date) < new Date();

  return (
    <div className="min-h-screen bg-gray-50 font-sans pb-20">
      <Toaster position="top-right" richColors />
      <div className="bg-white border-b sticky top-0 z-30 px-4 py-4 shadow-sm">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <button onClick={onBack} className="flex items-center text-gray-500 hover:text-purple-600 font-medium transition-colors">
            <ArrowLeft className="w-5 h-5 mr-2" />
            Dashboard
          </button>
          <h1 className="text-xl font-bold text-gray-800">Offer Management</h1>
          {!showForm && (
            <button onClick={() => setShowForm(true)} className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 font-bold shadow-md transition-all active:scale-95">
              <Plus className="w-4 h-4" /> Create
            </button>
          )}
        </div>
      </div>

      <div className="max-w-5xl mx-auto p-4 mt-6">
        {showForm && (
          <div className="bg-white rounded-2xl shadow-xl p-6 border border-purple-100 mb-8">
            <h2 className="text-lg font-bold mb-6 flex items-center gap-2">
              <Gift className="w-5 h-5 text-purple-600" />
              {editingOffer ? "Edit Coupon" : "New Promotional Offer"}
            </h2>
            <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-bold text-gray-700">Coupon Code</label>
                <input className="w-full p-3 bg-gray-50 border rounded-xl focus:ring-2 focus:ring-purple-500 outline-none uppercase font-mono" placeholder="e.g. FESTIVE50" value={formData.code} onChange={(e) => setFormData({...formData, code: e.target.value})} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-bold text-gray-700">Short Description</label>
                <input className="w-full p-3 bg-gray-50 border rounded-xl focus:ring-2 focus:ring-purple-500 outline-none" placeholder="e.g. 50% off on first purchase" value={formData.description} onChange={(e) => setFormData({...formData, description: e.target.value})} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-bold text-gray-700">Discount Type</label>
                <select className="w-full p-3 bg-gray-50 border rounded-xl focus:ring-2 focus:ring-purple-500 outline-none" value={formData.discountType} onChange={(e) => setFormData({...formData, discountType: e.target.value as "percentage" | "fixed"})}>
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed Amount (₹)</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-bold text-gray-700">Value</label>
                <input type="number" className="w-full p-3 bg-gray-50 border rounded-xl focus:ring-2 focus:ring-purple-500 outline-none" placeholder="Amount or %" value={formData.discountValue} onChange={(e) => setFormData({...formData, discountValue: e.target.value})} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-bold text-gray-700">Min Purchase (₹)</label>
                <input type="number" className="w-full p-3 bg-gray-50 border rounded-xl focus:ring-2 focus:ring-purple-500 outline-none" value={formData.minPurchase} onChange={(e) => setFormData({...formData, minPurchase: e.target.value})} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-bold text-gray-700">Expiry Date</label>
                <input type="date" className="w-full p-3 bg-gray-50 border rounded-xl focus:ring-2 focus:ring-purple-500 outline-none" value={formData.validUntil} onChange={(e) => setFormData({...formData, validUntil: e.target.value})} />
              </div>
              <div className="flex items-end gap-3 md:col-span-2">
                <button type="submit" className="flex-1 bg-purple-600 text-white py-3 rounded-xl font-bold hover:bg-purple-700 transition-all">{editingOffer ? "Save Changes" : "Create Offer"}</button>
                <button type="button" onClick={resetForm} className="px-6 py-3 bg-gray-100 text-gray-600 rounded-xl font-bold hover:bg-gray-200 transition-all">Cancel</button>
              </div>
            </form>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {offers.length > 0 ? (
            offers.map((offer) => (
              <div key={offer._id || offer.code} className={`bg-white rounded-2xl p-5 shadow-md border-l-4 transition-all hover:shadow-lg ${!offer.isActive || isExpired(offer.validUntil) ? "border-gray-300 opacity-75" : "border-purple-500"}`}>
                <div className="flex justify-between items-start mb-4">
                  <div className="p-2 bg-purple-50 rounded-lg"><Tag className="w-6 h-6 text-purple-600" /></div>
                  <div className="flex gap-1">
                    <button onClick={() => handleEdit(offer)} className="p-2 hover:bg-blue-50 text-blue-600 rounded-lg transition-colors"><Edit2 className="w-4 h-4" /></button>
                    <button onClick={() => handleDelete(offer._id)} className="p-2 hover:bg-red-50 text-red-500 rounded-lg transition-colors"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </div>
                <div className="mb-4">
                  <h3 className="text-xl font-black text-gray-900 font-mono tracking-tighter">{offer.code}</h3>
                  <p className="text-sm text-gray-500 font-medium">{offer.description}</p>
                </div>
                <div className="flex flex-wrap gap-4 text-xs font-bold uppercase tracking-wider text-gray-400 mb-6">
                  <div className="flex items-center gap-1"><Percent className="w-3 h-3" />{offer.discountType === 'percentage' ? `${offer.discountValue}%` : `₹${offer.discountValue}`} Off</div>
                  <div className="flex items-center gap-1"><Clock className="w-3 h-3" />{offer.usageCount || 0} Uses</div>
                  {offer.validUntil && (
                    <div className={`flex items-center gap-1 ${isExpired(offer.validUntil) ? "text-red-500" : "text-green-600"}`}>
                      <Calendar className="w-3 h-3" />
                      {isExpired(offer.validUntil) ? "Expired" : offer.validUntil}
                    </div>
                  )}
                </div>
                <button onClick={() => toggleActive(offer)} className={`w-full py-2 rounded-lg font-bold text-sm transition-all ${offer.isActive ? "bg-green-50 text-green-700 hover:bg-green-100" : "bg-gray-100 text-gray-500 hover:bg-gray-200"}`}>
                  {offer.isActive ? "Offer Active" : "Offer Paused"}
                </button>
              </div>
            ))
          ) : (
            <div className="col-span-full py-20 bg-white rounded-3xl border-2 border-dashed border-gray-200 flex flex-col items-center justify-center text-center px-6">
              <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4"><Gift className="w-8 h-8 text-gray-300" /></div>
              <h3 className="text-lg font-bold text-gray-800">No active promotions</h3>
              <p className="text-gray-500 max-w-xs mb-6">Create coupons to give your customers discounts at checkout.</p>
              <button onClick={() => setShowForm(true)} className="text-purple-600 font-bold hover:underline">Click here to create your first offer</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
