import { useMemo, useState } from "react";
import { CheckCircle, Download, Printer, Home } from "lucide-react";
import { toast, Toaster } from "sonner";
import type { CartItem } from "../../types/cart";

interface ReceiptScreenProps {
  cart: CartItem[];
  subtotal: number;
  gst: number;
  total: number;
  paymentMethod: string;
  discount?: number;
  offerCode?: string;
  onStartNew: () => void;
}

export function ReceiptScreen({ cart, subtotal, gst, total, paymentMethod, discount = 0, offerCode, onStartNew }: ReceiptScreenProps) {
  const [transactionId] = useState(() => `TXN-${Math.random().toString(36).toUpperCase().slice(2, 10)}`);
  const date = new Date().toLocaleString();

  const totalSavings = useMemo(() => {
    const itemSavings = cart.reduce((acc, item) => {
      if (!item.productOffer) return acc;
      const original = item.price * item.quantity;
      let discounted = original;
      if (item.productOffer.offerType === "bogo") {
        discounted = item.price * (item.quantity - Math.floor(item.quantity / 2));
      } else if (item.productOffer.discountValue) {
        discounted = original * (1 - item.productOffer.discountValue / 100);
      }
      return acc + (original - discounted);
    }, 0);
    return itemSavings + discount;
  }, [cart, discount]);

  const downloadReceipt = () => {
    const lines = [
      "SMARTMART RECEIPT",
      "---------------------------",
      `ID: ${transactionId}`,
      `Date: ${date}`,
      `Payment: ${paymentMethod.toUpperCase()}`,
      offerCode ? `Offer: ${offerCode}` : "",
      "",
      ...cart.map((i) => `${i.name} x${i.quantity}  -  Rs.${(i.price * i.quantity).toFixed(2)}`),
      "",
      `Subtotal: Rs.${subtotal.toFixed(2)}`,
      `GST: Rs.${gst.toFixed(2)}`,
      `Discount: Rs.${totalSavings.toFixed(2)}`,
      `Total: Rs.${total.toFixed(2)}`,
      "",
      "Thank you for shopping.",
    ].filter(Boolean);
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Receipt-${transactionId}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Receipt downloaded");
  };

  return (
    <div className="bg-gray-50 min-h-[520px] p-4 md:p-6 print:bg-white">
      <Toaster richColors position="top-center" />
      <div className="max-w-xl mx-auto">
        <div className="text-center mb-6 print:hidden">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-green-100 rounded-full mb-3">
            <CheckCircle className="w-8 h-8 text-green-600" />
          </div>
          <h2 className="text-2xl font-semibold text-gray-900">Payment successful</h2>
          <p className="text-sm text-gray-500 mt-1">Your receipt is ready.</p>
        </div>

        <div className="bg-white border border-gray-200 rounded-lg p-6 shadow-sm print:shadow-none print:border-gray-300">
          <div className="text-center border-b border-gray-200 pb-4 mb-4">
            <h3 className="text-lg font-bold text-gray-900">SmartMart</h3>
            <p className="text-xs text-gray-500 mt-1">Self-checkout receipt</p>
            <div className="mt-3 text-xs text-gray-500 space-y-0.5">
              <p className="font-mono">{transactionId}</p>
              <p>{date}</p>
              <p>Payment: <span className="font-medium text-gray-700 uppercase">{paymentMethod}</span></p>
              {offerCode && <p>Offer code: <span className="font-medium text-gray-700">{offerCode}</span></p>}
            </div>
          </div>

          <div className="space-y-3 mb-4">
            {cart.map((item) => {
              const originalPrice = item.price * item.quantity;
              let finalPrice = originalPrice;
              if (item.productOffer?.offerType === "bogo") {
                finalPrice = item.price * (item.quantity - Math.floor(item.quantity / 2));
              } else if (item.productOffer?.offerType === "percentage") {
                finalPrice = originalPrice * (1 - (item.productOffer.discountValue || 0) / 100);
              }
              return (
                <div key={item.barcode} className="flex justify-between gap-4 text-sm">
                  <div>
                    <p className="font-medium text-gray-800">{item.name}</p>
                    <p className="text-xs text-gray-500">{item.quantity} x ₹{item.price.toFixed(2)}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium text-gray-900">₹{finalPrice.toFixed(2)}</p>
                    {finalPrice < originalPrice && <p className="text-xs text-gray-400 line-through">₹{originalPrice.toFixed(2)}</p>}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="border-t border-gray-200 pt-4 space-y-2 text-sm">
            <div className="flex justify-between text-gray-600"><span>Subtotal</span><span>₹{subtotal.toFixed(2)}</span></div>
            <div className="flex justify-between text-gray-600"><span>GST (18%)</span><span>₹{gst.toFixed(2)}</span></div>
            {totalSavings > 0 && <div className="flex justify-between text-green-700"><span>Savings</span><span>-₹{totalSavings.toFixed(2)}</span></div>}
            <div className="flex justify-between items-center pt-2 border-t border-gray-200">
              <span className="font-semibold text-gray-900">Total paid</span>
              <span className="text-xl font-semibold text-gray-900">₹{total.toFixed(2)}</span>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 print:hidden">
            <button onClick={() => window.print()} className="flex items-center justify-center gap-2 py-2.5 border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 rounded-md font-medium">
              <Printer className="w-4 h-4" /> Print
            </button>
            <button onClick={downloadReceipt} className="flex items-center justify-center gap-2 py-2.5 border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 rounded-md font-medium">
              <Download className="w-4 h-4" /> Download
            </button>
            <button onClick={onStartNew} className="col-span-2 flex items-center justify-center gap-2 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md font-medium">
              <Home className="w-4 h-4" /> New checkout
            </button>
          </div>

          <p className="mt-6 text-center text-xs text-gray-500">Thank you for shopping at SmartMart.</p>
        </div>
      </div>
    </div>
  );
}
