import { useState, useMemo } from "react";
import { ScanBarcode, Plus, Minus, ShoppingCart, Camera, LogOut, LayoutDashboard, Tag, Trash2 } from "lucide-react";
import { Button } from "./button";
import { Input } from "./input";
import { Card } from "./card";
import { Label } from "./label";
import type { CartItem } from "../../types/cart";
import type { Offer } from "../../types/offers";
import { toast } from "sonner";
import { BarcodeScanner } from "./BarCode";
import { Suggestions } from "./Suggestions";
import { ChatBot } from "./ChatBot";
import { api } from "../../api";

interface ScannerScreenProps {
  onProceedToPayment: (cart: CartItem[], subtotal: number, gst: number, total: number, offerCode?: string, discount?: number) => void;
  onLogout?: () => void;
  onViewDashboard?: () => void;
  userType?: "user" | "admin" | null;
  phoneNumber?: string;
}

export function ScannerScreen({ onProceedToPayment, onLogout, onViewDashboard, userType, phoneNumber }: ScannerScreenProps) {
  const [barcode, setBarcode] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [showCamera, setShowCamera] = useState(false);
  const [offerCode, setOfferCode] = useState("");
  const [appliedOffer, setAppliedOffer] = useState<(Offer & { discount: number }) | null>(null);

  const GST_RATE = 0.18;

  const handleAddToCart = async (barcodeText: string) => {
    const cleanBarcode = barcodeText.trim();
    if (!cleanBarcode) return;
    if (cleanBarcode.includes("://")) {
      toast.error("That looks like a QR link, not a product barcode.");
      return;
    }
    try {
      const product = await api.getProductByBarcode(cleanBarcode);
      if (!product || product.isActive === false) {
        toast.error("Product is not active.");
        return;
      }
      if (!product.name || product.price === undefined || product.price === null) {
        toast.error("Product name or price is missing. Ask admin to update it.");
        return;
      }
      setCart((prevCart) => {
        const existingItem = prevCart.find((item) => item.barcode === cleanBarcode);
        if (existingItem) {
          return prevCart.map((item) =>
            item.barcode === cleanBarcode ? { ...item, quantity: item.quantity + 1 } : item
          );
        }
        return [...prevCart, { barcode: product.barcode, name: product.name, price: product.price, stock: product.stock, quantity: 1 }];
      });
      toast.success(`${product.name} added`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      if (/cannot reach the server|failed to fetch|network/i.test(message)) {
        toast.error("Cannot reach the backend server. Check the connection.");
      } else {
        toast.error("Product not registered yet. Ask admin to add it first.");
      }
    }
  };

  const removeItem = (barcode: string) => setCart(prevCart => prevCart.filter(item => item.barcode !== barcode));

  const updateQuantity = (barcode: string, delta: number) => {
    setCart(prevCart => prevCart.map(item =>
      item.barcode === barcode ? { ...item, quantity: Math.max(1, item.quantity + delta) } : item
    ));
  };

  const totals = useMemo(() => {
    let subtotal = 0;
    let productDiscount = 0;
    cart.forEach((item) => {
      const itemTotal = item.price * item.quantity;
      subtotal += itemTotal;
      if (item.productOffer) {
        if (item.productOffer.offerType === "bogo") {
          const freeItems = Math.floor(item.quantity / 2);
          productDiscount += item.price * freeItems;
        } else if (item.productOffer.offerType === "percentage" && item.productOffer.discountValue) {
          productDiscount += itemTotal * (item.productOffer.discountValue / 100);
        }
      }
    });
    let couponDiscount = 0;
    if (appliedOffer) {
      const remainingAmount = subtotal - productDiscount;
      if (appliedOffer.discountType === "percentage") {
        couponDiscount = remainingAmount * (appliedOffer.discountValue / 100);
        if (appliedOffer.maxDiscount) couponDiscount = Math.min(couponDiscount, appliedOffer.maxDiscount);
      } else {
        couponDiscount = Math.min(appliedOffer.discountValue, remainingAmount);
      }
    }
    const totalDiscount = productDiscount + couponDiscount;
    const finalSubtotal = subtotal - totalDiscount;
    const gst = finalSubtotal * GST_RATE;
    const total = finalSubtotal + gst;
    return { subtotal, totalDiscount, gst, total };
  }, [cart, appliedOffer]);

  const applyOffer = async () => {
    if (!offerCode.trim()) return;
    try {
      const offers: Offer[] = await api.getOffers();
      const offer = offers.find(o => o.code === offerCode.toUpperCase() && o.isActive);
      if (!offer) { toast.error("Invalid offer code"); return; }
      if (offer.validUntil && new Date(offer.validUntil) < new Date()) { toast.error("Offer expired"); return; }
      if (offer.minPurchase && totals.subtotal < offer.minPurchase) { toast.error(`Minimum purchase ₹${offer.minPurchase} required`); return; }
      setAppliedOffer({ ...offer, discount: offer.discountValue });
      toast.success("Offer applied");
    } catch {
      toast.error("Could not validate offer");
    }
  };

  const handleProceedToPayment = () => {
    onProceedToPayment(cart, totals.subtotal, totals.gst, totals.total, offerCode, totals.totalDiscount);
  };

  return (
    <div className="bg-gray-50 p-4 md:p-6">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
          <div>
            <h2 className="text-2xl font-semibold text-gray-900">Checkout</h2>
            <p className="text-sm text-gray-500">Scan products and review the cart</p>
          </div>
          <div className="flex gap-2">
            {onViewDashboard && userType === "admin" && (
              <Button variant="outline" onClick={onViewDashboard} className="bg-white">
                <LayoutDashboard className="w-4 h-4 mr-2" /> Dashboard
              </Button>
            )}
            <Button variant="outline" onClick={onLogout} className="bg-white text-red-600 border-red-200 hover:bg-red-50">
              <LogOut className="w-4 h-4 mr-2" /> Logout
            </Button>
          </div>
        </div>

        {userType === "user" && phoneNumber && (
          <Suggestions phoneNumber={phoneNumber} onAddItem={handleAddToCart} />
        )}

        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-4">
            <Card className="p-5 bg-white border border-gray-200 shadow-sm">
              <div className="flex items-center gap-2 mb-4">
                <ScanBarcode className="w-5 h-5 text-gray-700" />
                <h3 className="text-base font-semibold text-gray-900">Add product</h3>
              </div>
              <div className="flex gap-2">
                <Input
                  placeholder="Enter or scan barcode"
                  value={barcode}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setBarcode(e.target.value)}
                  onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => { if (e.key === "Enter") { handleAddToCart(barcode); setBarcode(""); } }}
                  className="h-10 border-gray-300"
                  autoFocus
                />
                <Button onClick={() => setShowCamera(true)} variant="outline" className="h-10 px-3 bg-white">
                  <Camera className="w-4 h-4" />
                </Button>
                <Button onClick={() => { handleAddToCart(barcode); setBarcode(""); }} className="h-10 px-5 bg-blue-600 hover:bg-blue-700 text-white">
                  Add
                </Button>
              </div>
              <p className="mt-2 text-xs text-gray-500">Any barcode registered in Admin → Products can be scanned or typed here.</p>
            </Card>

            <Card className="p-5 bg-white border border-gray-200 shadow-sm min-h-[320px]">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <ShoppingCart className="w-5 h-5 text-gray-700" />
                  <h3 className="text-base font-semibold text-gray-900">Cart</h3>
                </div>
                <span className="text-sm text-gray-500">{cart.reduce((acc, item) => acc + item.quantity, 0)} items</span>
              </div>

              {cart.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-gray-400 border border-dashed border-gray-200 rounded-md">
                  <ScanBarcode className="w-10 h-10 mb-3" />
                  <p className="text-sm">No items added yet</p>
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {cart.map((item) => (
                    <div key={item.barcode} className="flex items-center gap-4 py-3">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-gray-900">{item.name}</p>
                        <p className="text-xs text-gray-500">₹{item.price.toFixed(2)} each · {item.barcode}</p>
                      </div>
                      <div className="flex items-center border border-gray-200 rounded-md">
                        <button onClick={() => { if (item.quantity === 1) removeItem(item.barcode); else updateQuantity(item.barcode, -1); }} className="p-2 hover:bg-gray-50 text-gray-600">
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="w-8 text-center text-sm font-medium">{item.quantity}</span>
                        <button onClick={() => updateQuantity(item.barcode, 1)} className="p-2 hover:bg-gray-50 text-gray-600">
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="w-20 text-right font-medium text-gray-900">₹{(item.price * item.quantity).toFixed(2)}</div>
                      <button onClick={() => removeItem(item.barcode)} className="p-2 text-gray-400 hover:text-red-600" title="Remove">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <div className="lg:col-span-4">
            <Card className="p-5 bg-white border border-gray-200 shadow-sm sticky top-4">
              <h3 className="text-base font-semibold text-gray-900 mb-4">Order summary</h3>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between text-gray-600"><span>Subtotal</span><span>₹{totals.subtotal.toFixed(2)}</span></div>
                {totals.totalDiscount > 0 && (
                  <div className="flex justify-between text-green-700">
                    <span className="flex items-center gap-1"><Tag className="w-4 h-4" /> Discount</span>
                    <span>-₹{totals.totalDiscount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between text-gray-600"><span>GST (18%)</span><span>₹{totals.gst.toFixed(2)}</span></div>
                <div className="pt-3 border-t border-gray-200 flex justify-between items-end">
                  <span className="font-medium text-gray-900">Total</span>
                  <span className="text-2xl font-semibold text-gray-900">₹{totals.total.toFixed(2)}</span>
                </div>
              </div>

              <div className="mt-5">
                <Label className="text-sm text-gray-700 mb-1 block">Promo code</Label>
                <div className="flex gap-2">
                  <Input placeholder="Enter code" value={offerCode} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setOfferCode(e.target.value.toUpperCase())} className="h-9 border-gray-300" />
                  <Button onClick={applyOffer} variant="outline" className="h-9 bg-white">Apply</Button>
                </div>
                {appliedOffer && <p className="mt-2 text-xs text-green-700">Applied: {appliedOffer.code}</p>}
              </div>

              <Button onClick={handleProceedToPayment} disabled={cart.length === 0} className="w-full mt-6 h-11 bg-blue-600 hover:bg-blue-700 text-white font-medium">
                Proceed to payment
              </Button>
            </Card>
          </div>
        </div>
      </div>

      {showCamera && (
        <BarcodeScanner
          onScan={(code: string) => { handleAddToCart(code); setShowCamera(false); }}
          onClose={() => setShowCamera(false)}
        />
      )}

      <ChatBot phoneNumber={phoneNumber} />
    </div>
  );
}

