import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, IndianRupee, RefreshCw, ShieldCheck, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "./button";
import { Card } from "./card";
import { api, type UpiPaymentRecord } from "../../api";

interface PendingPaymentsProps {
  onBack: () => void;
}

const STORE_UPI_NUMBER = "7483392370";

const formatPhone = (num: string) => {
  const cleaned = (num || "").replace(/\D/g, "");
  const match = cleaned.match(/^(\d{3})(\d{3})(\d{4})$/);
  return match ? `${match[1]}-${match[2]}-${match[3]}` : num || "Walk-in customer";
};

const formatTime = (value?: string) => {
  if (!value) return "";
  return new Date(value).toLocaleString();
};

export function PendingPayments({ onBack }: PendingPaymentsProps) {
  const [payments, setPayments] = useState<UpiPaymentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await api.getUpiPayments("pending");
      setPayments(data);
    } catch {
      toast.error("Failed to load pending payments");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 10000);
    return () => clearInterval(timer);
  }, [load]);

  const approve = async (payment: UpiPaymentRecord) => {
    const ok = window.confirm(
      `Confirm ₹${payment.amount.toFixed(2)} was received on ${STORE_UPI_NUMBER} for UTR ${payment.utr}?\n\nApproving generates the bill and records the sale.`
    );
    if (!ok) return;
    setBusyId(payment._id);
    try {
      await api.approveUpiPayment(payment._id);
      toast.success("Payment approved and bill generated");
      setPayments((prev) => prev.filter((p) => p._id !== payment._id));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not approve payment");
    } finally {
      setBusyId("");
    }
  };

  const reject = async (payment: UpiPaymentRecord) => {
    const note = window.prompt(
      `Reject UTR ${payment.utr}? Enter a reason (shown to the customer):`,
      "Payment not received"
    );
    if (note === null) return;
    setBusyId(payment._id);
    try {
      await api.rejectUpiPayment(payment._id, note);
      toast.success("Payment rejected");
      setPayments((prev) => prev.filter((p) => p._id !== payment._id));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not reject payment");
    } finally {
      setBusyId("");
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" onClick={onBack}>
              <ArrowLeft className="w-4 h-4 mr-2" />Back
            </Button>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">UPI Payment Verification</h1>
              <p className="text-sm text-gray-600">Approve only after the money shows in PhonePe / bank for {STORE_UPI_NUMBER}.</p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={load}>
            <RefreshCw className="w-4 h-4 mr-2" />Refresh
          </Button>
        </div>

        <Card className="p-4 mb-6 border-blue-200 bg-blue-50">
          <p className="flex items-start gap-2 text-sm text-blue-900">
            <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" />
            <span>
              Payments are verified automatically when the bank / PhonePe message on <strong>{STORE_UPI_NUMBER}</strong> is
              forwarded to this server (matching UTR is approved and the bill is generated). You can still approve or reject
              manually below if no message was received.
            </span>
          </p>
        </Card>

        {loading ? (
          <div className="flex items-center justify-center py-16 text-gray-500">Loading pending payments...</div>
        ) : payments.length === 0 ? (
          <Card className="p-10 text-center">
            <CheckCircle2 className="w-10 h-10 text-green-500 mx-auto mb-3" />
            <p className="text-gray-900 font-medium">No pending UPI payments</p>
            <p className="text-sm text-gray-500">New customer submissions will appear here automatically.</p>
          </Card>
        ) : (
          <div className="space-y-4">
            {payments.map((payment) => (
              <Card key={payment._id} className="p-5">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <IndianRupee className="w-5 h-5 text-green-600" />
                      <span className="text-2xl font-semibold text-gray-900">₹{payment.amount.toFixed(2)}</span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-yellow-100 text-yellow-800">Pending</span>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-x-6 gap-y-1 text-sm mt-3">
                      <p className="text-gray-600">UTR: <span className="font-medium text-gray-900">{payment.utr}</span></p>
                      <p className="text-gray-600">Customer: <span className="font-medium text-gray-900">{formatPhone(payment.phoneNumber)}</span></p>
                      <p className="text-gray-600">Method: <span className="font-medium text-gray-900">{payment.paymentMethod.toUpperCase()}</span></p>
                      <p className="text-gray-600">Submitted: <span className="font-medium text-gray-900">{formatTime(payment.createdAt)}</span></p>
                    </div>
                    <div className="mt-3 text-sm">
                      <p className="text-gray-500 mb-1">Items</p>
                      <ul className="text-gray-700 space-y-0.5">
                        {payment.items.map((item, index) => (
                          <li key={`${payment._id}-${index}`} className="flex justify-between max-w-md">
                            <span className="truncate">{item.name} × {item.quantity}</span>
                            <span>₹{(item.price * item.quantity).toFixed(2)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <div className="flex md:flex-col gap-2 md:w-40">
                    <Button
                      onClick={() => approve(payment)}
                      disabled={busyId === payment._id}
                      className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                    >
                      <CheckCircle2 className="w-4 h-4 mr-2" />Approve
                    </Button>
                    <Button
                      onClick={() => reject(payment)}
                      disabled={busyId === payment._id}
                      variant="outline"
                      className="flex-1 text-red-600 border-red-200 hover:bg-red-50"
                    >
                      <XCircle className="w-4 h-4 mr-2" />Reject
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
