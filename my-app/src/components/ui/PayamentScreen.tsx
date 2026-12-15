import { useEffect, useRef, useState } from "react";
import { CreditCard, Smartphone, Wallet, ArrowLeft, CheckCircle2, Loader2, QrCode, Lock, ShieldCheck, Zap } from "lucide-react";
import { toast, Toaster } from "sonner";
import { api, PHONEPE_ORDER_STORAGE_KEY } from "../../api";
import type { CartItem } from "../../types/cart";

interface PaymentScreenProps {
  cart: CartItem[];
  subtotal: number;
  gst: number;
  total: number;
  phoneNumber?: string;
  discount?: number;
  offerCode?: string;
  phonepeOrderId?: string;
  onPaymentComplete: (paymentMethod: string, utrNumber?: string) => Promise<void> | void;
  onPaymentVerified: (method?: string) => void;
  onPhonePeFailed: (message: string) => void;
  onBack: () => void;
}

const UPI_METHODS = ["upi", "gpay", "phonepe", "paytm"];
const STORE_UPI_NUMBER = "7483392370";

interface PendingPayment {
  id: string;
  utr: string;
  amount: number;
}

function luhnValid(number: string) {
  let sum = 0;
  let double = false;
  for (let i = number.length - 1; i >= 0; i--) {
    let digit = Number(number[i]);
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return number.length >= 13 && sum % 10 === 0;
}

function expiryValid(value: string) {
  const match = value.match(/^(\d{2})\/(\d{2})$/);
  if (!match) return false;
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  if (month < 1 || month > 12) return false;
  return new Date(year, month, 1) > new Date();
}

export function PaymentScreen({
  cart,
  subtotal,
  gst,
  total,
  phoneNumber = "",
  discount = 0,
  offerCode = "",
  phonepeOrderId,
  onPaymentComplete,
  onPaymentVerified,
  onPhonePeFailed,
  onBack,
}: PaymentScreenProps) {
  const [selectedMethod, setSelectedMethod] = useState("");
  const [processing, setProcessing] = useState(false);
  const [utr, setUtr] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardName, setCardName] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvv, setCvv] = useState("");
  const [pending, setPending] = useState<PendingPayment | null>(null);
  const [phonepeConfigured, setPhonepeConfigured] = useState<boolean | null>(null);
  const verifiedRef = useRef(onPaymentVerified);
  verifiedRef.current = onPaymentVerified;
  const phonepeFailedRef = useRef(onPhonePeFailed);
  phonepeFailedRef.current = onPhonePeFailed;

  useEffect(() => {
    let active = true;
    api
      .getPhonePeConfig()
      .then((config) => {
        if (active) setPhonepeConfigured(config.configured);
      })
      .catch(() => {
        if (active) setPhonepeConfigured(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!phonepeOrderId) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;

    const check = async () => {
      try {
        const result = await api.getPhonePeStatus(phonepeOrderId);
        if (!active) return;

        if (result.status === "approved") {
          toast.success("Payment successful. Your bill is ready.");
          verifiedRef.current("phonepe");
          return;
        }
        if (result.status === "rejected") {
          phonepeFailedRef.current(result.note || "Payment failed. Please try again.");
          return;
        }
      } catch {
        // keep polling quietly
      }
      if (active) timer = setTimeout(check, 2500);
    };

    check();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [phonepeOrderId]);

  const paymentMethods = [
    { id: "upi", name: "UPI / QR", icon: Smartphone },
    { id: "gpay", name: "Google Pay", icon: Smartphone },
    { id: "phonepe", name: "PhonePe", icon: Smartphone },
    { id: "paytm", name: "Paytm", icon: Wallet },
    { id: "card", name: "Debit / Credit Card", icon: CreditCard },
  ];

  const isUpi = UPI_METHODS.includes(selectedMethod);
  const isCard = selectedMethod === "card";

  useEffect(() => {
    if (!pending) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;

    const check = async () => {
      try {
        const record = await api.getUpiPayment(pending.id);
        if (!active) return;

        if (record.status === "approved") {
          toast.success("Payment verified. Your bill is ready.");
          setPending(null);
          setProcessing(false);
          verifiedRef.current();
          return;
        }
        if (record.status === "rejected") {
          toast.error(record.note || "Payment could not be verified by the store. Please try again.");
          setPending(null);
          setProcessing(false);
          return;
        }
      } catch {
        // keep polling quietly
      }
      if (active) timer = setTimeout(check, 3000);
    };

    timer = setTimeout(check, 2000);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [pending]);

  const submitUpiForVerification = async () => {
    setProcessing(true);
    try {
      const created = await api.createUpiPayment({
        phoneNumber,
        utr,
        items: cart.map((item) => ({
          barcode: item.barcode,
          name: item.name,
          price: item.price,
          quantity: item.quantity,
        })),
        subtotal,
        gst,
        total,
        paymentMethod: selectedMethod || "upi",
        discount,
        offerCode,
      });
      setPending({ id: created._id, utr: created.utr, amount: created.amount });
    } catch (err) {
      setProcessing(false);
      toast.error(err instanceof Error ? err.message : "Could not submit the UTR. Please try again.");
    }
  };

  const startPhonePe = async () => {
    setProcessing(true);
    try {
      const created = await api.createPhonePePayment({
        phoneNumber,
        items: cart.map((item) => ({
          barcode: item.barcode,
          name: item.name,
          price: item.price,
          quantity: item.quantity,
        })),
        subtotal,
        gst,
        total,
        discount,
        offerCode,
      });
      sessionStorage.setItem(
        PHONEPE_ORDER_STORAGE_KEY,
        JSON.stringify({
          merchantOrderId: created.merchantOrderId,
          cart,
          subtotal,
          gst,
          total,
          discount,
          offerCode,
          phoneNumber,
        })
      );
      window.location.href = created.redirectUrl;
    } catch (err) {
      setProcessing(false);
      toast.error(err instanceof Error ? err.message : "Could not start the PhonePe payment.");
    }
  };

  const submitManualUpi = async () => {
    if (!/^\d{12}$/.test(utr.trim())) {
      toast.error("Enter the 12-digit UPI reference (UTR) from your payment.");
      return;
    }
    await submitUpiForVerification();
  };

  const handlePayment = async () => {
    if (!selectedMethod) {
      toast.error("Please select a payment method");
      return;
    }

    if (isUpi) {
      await startPhonePe();
      return;
    }

    if (isCard) {
      const digits = cardNumber.replace(/\s/g, "");
      if (!cardName.trim()) {
        toast.error("Enter the name on the card");
        return;
      }
      if (!luhnValid(digits)) {
        toast.error("Enter a valid card number");
        return;
      }
      if (!expiryValid(expiry)) {
        toast.error("Enter a valid expiry date (MM/YY)");
        return;
      }
      if (!/^\d{3,4}$/.test(cvv)) {
        toast.error("Enter a valid CVV");
        return;
      }

      setProcessing(true);
      try {
        await new Promise((resolve) => setTimeout(resolve, 1600));
        await onPaymentComplete("card");
      } catch (err) {
        setProcessing(false);
        toast.error(err instanceof Error ? err.message : "Payment failed. Please try again.");
      }
    }
  };

  const cancelVerification = () => {
    setPending(null);
    setProcessing(false);
  };

  return (
    <div className="bg-gray-50 min-h-[520px]">
      <Toaster position="top-center" richColors />
      <div className="bg-white border-b border-gray-200 px-4 py-3">
        <div className="max-w-5xl mx-auto flex items-center gap-3">
          <button onClick={onBack} disabled={processing} className="p-2 hover:bg-gray-100 rounded-md text-gray-600 disabled:opacity-50">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Payment</h2>
            <p className="text-xs text-gray-500">Choose a payment method to complete your order</p>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto p-4 md:p-6 grid md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-4">
          {phonepeOrderId ? (
            <div className="bg-white border border-gray-200 rounded-lg p-6 flex flex-col items-center text-center">
              <div className="w-14 h-14 rounded-full bg-indigo-50 flex items-center justify-center mb-4">
                <Loader2 className="w-7 h-7 text-indigo-600 animate-spin" />
              </div>
              <h3 className="text-base font-semibold text-gray-900">Confirming your PhonePe payment</h3>
              <p className="text-sm text-gray-600 mt-2 max-w-md">
                We are verifying the payment of <span className="font-semibold">₹{total.toFixed(2)}</span> with PhonePe.
                This usually takes a few seconds. Your bill will open automatically once the payment succeeds.
              </p>
              <p className="mt-4 text-xs text-gray-500">Please keep this page open.</p>
            </div>
          ) : pending ? (
            <div className="bg-white border border-gray-200 rounded-lg p-6 flex flex-col items-center text-center">
              <div className="w-14 h-14 rounded-full bg-blue-50 flex items-center justify-center mb-4">
                <Loader2 className="w-7 h-7 text-blue-600 animate-spin" />
              </div>
              <h3 className="text-base font-semibold text-gray-900">Waiting for store verification</h3>
              <p className="text-sm text-gray-600 mt-2 max-w-md">
                Your UTR was submitted. We are checking the store's PhonePe / bank message for{" "}
                <span className="font-semibold">₹{pending.amount.toFixed(2)}</span> received on{" "}
                <span className="font-semibold">{STORE_UPI_NUMBER}</span>. Your bill appears automatically once the payment is confirmed.
              </p>
              <div className="mt-5 w-full max-w-sm bg-gray-50 border border-gray-200 rounded-md p-4 text-left text-sm space-y-2">
                <div className="flex justify-between"><span className="text-gray-500">UTR</span><span className="font-medium text-gray-900">{pending.utr}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">Amount</span><span className="font-medium text-gray-900">₹{pending.amount.toFixed(2)}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">Payee</span><span className="font-medium text-gray-900">{STORE_UPI_NUMBER}</span></div>
              </div>
              <p className="mt-4 text-xs text-gray-500">Keep this screen open. Your bill is generated only after the store confirms the payment.</p>
              <button
                onClick={cancelVerification}
                className="mt-4 text-sm text-gray-600 underline hover:text-gray-900"
              >
                Cancel and edit details
              </button>
            </div>
          ) : (
            <>
              <div className="bg-white border border-gray-200 rounded-lg p-5">
                <h3 className="text-sm font-semibold text-gray-900 mb-4">Payment method</h3>
                <div className="space-y-2">
                  {paymentMethods.map((method) => {
                    const Icon = method.icon;
                    const isSelected = selectedMethod === method.id;
                    return (
                      <button
                        key={method.id}
                        disabled={processing}
                        onClick={() => setSelectedMethod(method.id)}
                        className={`w-full flex items-center gap-3 p-4 rounded-md border text-left transition-colors ${
                          isSelected ? "border-blue-600 bg-blue-50" : "border-gray-200 bg-white hover:bg-gray-50"
                        }`}
                      >
                        <div className={`p-2 rounded-md ${isSelected ? "bg-blue-100 text-blue-700" : "bg-gray-100 text-gray-600"}`}>
                          <Icon className="w-5 h-5" />
                        </div>
                        <span className={`flex-1 font-medium ${isSelected ? "text-blue-900" : "text-gray-800"}`}>{method.name}</span>
                        {isSelected && <CheckCircle2 className="w-5 h-5 text-blue-600" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {isUpi && (
                <div className="bg-white border border-gray-200 rounded-lg p-5">
                  <div className="flex items-center gap-2 mb-3">
                    <Zap className="w-5 h-5 text-indigo-600" />
                    <h3 className="text-sm font-semibold text-gray-900">Instant UPI payment</h3>
                    <span className="ml-auto text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700">Fastest</span>
                  </div>
                  <p className="text-sm text-gray-600">
                    Tap <span className="font-medium">Pay ₹{total.toFixed(2)} with PhonePe</span> below. The amount is filled in
                    automatically — just approve it in your UPI app. Your bill prints the moment the payment succeeds, with no
                    counter approval needed.
                  </p>
                  {phonepeConfigured === false && (
                    <p className="mt-3 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-md p-2">
                      Instant PhonePe checkout is not configured yet. Add your PhonePe Client ID and Secret on the server to enable
                      it, or use manual UPI below.
                    </p>
                  )}

                  <div className="mt-4 pt-4 border-t border-gray-200">
                    <div className="flex items-center gap-2 mb-3">
                      <QrCode className="w-4 h-4 text-gray-600" />
                      <p className="text-xs uppercase tracking-wide text-gray-500">Or scan & pay manually</p>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-5 items-center sm:items-start">
                      <img
                        src="/upi/upi.jpg"
                        alt="PhonePe UPI QR code"
                        className="w-48 h-48 object-contain rounded-md border border-gray-200 bg-white p-2"
                        onError={(e) => {
                          const img = e.target as HTMLImageElement;
                          if (!img.dataset.fallback) {
                            img.dataset.fallback = "1";
                            img.src = "/upi-qr.jpeg";
                          }
                        }}
                      />
                      <div className="flex-1 w-full">
                        <p className="text-xs uppercase tracking-wide text-gray-500">Amount to pay</p>
                        <p className="text-2xl font-semibold text-gray-900 mb-1">₹{total.toFixed(2)}</p>
                        <p className="text-xs text-gray-500 mb-3">Paying to <span className="font-medium text-gray-700">{STORE_UPI_NUMBER}</span></p>
                        <ol className="text-sm text-gray-600 list-decimal list-inside space-y-1 mb-4">
                          <li>Scan the QR with PhonePe or any UPI app.</li>
                          <li>Pay the exact amount shown above.</li>
                          <li>Enter the 12-digit UPI reference (UTR) below.</li>
                        </ol>
                        <label className="block text-sm font-medium text-gray-700 mb-1">UPI reference (UTR)</label>
                        <input
                          inputMode="numeric"
                          value={utr}
                          onChange={(e) => setUtr(e.target.value.replace(/\D/g, "").slice(0, 12))}
                          placeholder="12-digit UTR"
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        />
                        <button
                          onClick={submitManualUpi}
                          disabled={processing || utr.trim().length !== 12}
                          className="mt-3 w-full py-2 rounded-md font-medium border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                        >
                          Submit UTR for store verification
                        </button>
                        <p className="mt-2 flex items-center gap-1.5 text-xs text-gray-500">
                          <ShieldCheck className="w-3.5 h-3.5" /> Manual UPI is checked by the store before your bill is generated.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {isCard && (
                <div className="bg-white border border-gray-200 rounded-lg p-5 space-y-4">
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-5 h-5 text-gray-700" />
                    <h3 className="text-sm font-semibold text-gray-900">Card details</h3>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Card number</label>
                    <input
                      inputMode="numeric"
                      value={cardNumber}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, "").slice(0, 16);
                        setCardNumber(digits.replace(/(.{4})/g, "$1 ").trim());
                      }}
                      placeholder="1234 5678 9012 3456"
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Name on card</label>
                    <input
                      value={cardName}
                      onChange={(e) => setCardName(e.target.value)}
                      placeholder="Card holder name"
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Expiry</label>
                      <input
                        inputMode="numeric"
                        value={expiry}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
                          setExpiry(digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits);
                        }}
                        placeholder="MM/YY"
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">CVV</label>
                      <input
                        type="password"
                        inputMode="numeric"
                        value={cvv}
                        onChange={(e) => setCvv(e.target.value.replace(/\D/g, "").slice(0, 4))}
                        placeholder="123"
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      />
                    </div>
                  </div>
                  <p className="flex items-center gap-1.5 text-xs text-gray-500">
                    <Lock className="w-3.5 h-3.5" /> Card details are validated locally and never stored.
                  </p>
                </div>
              )}
            </>
          )}
        </div>

        <div className="md:col-span-1">
          <div className="bg-white border border-gray-200 rounded-lg p-5">
            <h3 className="text-base font-semibold text-gray-900 mb-4">Order summary</h3>
            <div className="space-y-3 mb-4 max-h-52 overflow-y-auto pr-1">
              {cart.map((item) => (
                <div key={item.barcode} className="flex justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="text-gray-800 truncate">{item.name}</p>
                    <p className="text-gray-500 text-xs">Qty: {item.quantity}</p>
                  </div>
                  <p className="text-gray-800 font-medium">₹{(item.price * item.quantity).toFixed(2)}</p>
                </div>
              ))}
            </div>
            <div className="space-y-2 pt-4 border-t border-gray-200 text-sm">
              <div className="flex justify-between text-gray-600"><span>Subtotal</span><span>₹{subtotal.toFixed(2)}</span></div>
              <div className="flex justify-between text-gray-600"><span>GST (18%)</span><span>₹{gst.toFixed(2)}</span></div>
              <div className="flex justify-between text-gray-600"><span>Discount</span><span>-₹{discount.toFixed(2)}</span></div>
              <div className="flex justify-between items-center pt-2 border-t border-gray-200">
                <span className="font-semibold text-gray-900">Total</span>
                <span className="text-xl font-semibold text-gray-900">₹{total.toFixed(2)}</span>
              </div>
            </div>
            <button
              onClick={handlePayment}
              disabled={!selectedMethod || processing}
              className="w-full mt-5 py-2.5 rounded-md font-medium bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {processing ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> {pending ? "Waiting for store..." : "Processing..."}</>
              ) : isUpi ? (
                `Pay ₹${total.toFixed(2)} with PhonePe`
              ) : isCard ? (
                `Pay ₹${total.toFixed(2)}`
              ) : (
                "Confirm payment"
              )}
            </button>
            <p className="text-xs text-gray-500 mt-3 text-center">
              {isUpi ? "Secure payment via PhonePe — your bill is generated automatically after payment." : "Bill is shown only after a successful payment."}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
