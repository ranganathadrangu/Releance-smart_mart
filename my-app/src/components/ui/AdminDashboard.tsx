import { useState, useEffect, useMemo } from "react";
import {
  BarChart3, 
  TrendingUp, 
  ShoppingBag, 
  IndianRupee, 
  Tag, 
  Users,
  Gift,
  ArrowLeft,
  LogOut,
  Package,
  ReceiptText,
  Wallet
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { OfferManagement } from "@/components/ui/OfferManagement";
import { ProductOfferManagement } from "@/components/ui/ProductOfferManagement";
import { ProductManagement } from "@/components/ui/ProductManagement";
import { SalesHistory } from "@/components/ui/SalesHistory";
import { PendingPayments } from "@/components/ui/PendingPayments";
import { api } from "../../api";

interface Transaction {
  _id?: string;
  id?: string;
  date: string;
  phoneNumber: string;
  items: Array<{ name: string; quantity: number; price: number }>;
  subtotal: number;
  gst: number;
  total: number;
  paymentMethod: string;
  utrNumber?: string;
  discount?: number;
  offerCode?: string;
}

interface AdminDashboardProps {
  onLogout: () => void;
  onBack: () => void;
}

export function AdminDashboard({ onLogout, onBack }: AdminDashboardProps) {
  const [view, setView] = useState<"dashboard" | "offers" | "productOffers" | "products" | "sales" | "payments">("dashboard");
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  useEffect(() => {
    const loadData = async () => {
      try {
        const data = await api.getTransactions();
        setTransactions(data);
      } catch (err) {
        console.error("Failed to load transactions", err);
        setTransactions([]);
      }
    };
    loadData();
  }, []);

  const { todayTransactions, todayIncome, todayProductsSold, customerCount, paymentStats } = useMemo(() => {
    const today = new Date().toDateString();
    const filtered = transactions.filter(txn => new Date(txn.date).toDateString() === today);
    
    let income = 0;
    const products: Record<string, number> = {};
    const customers = new Set<string>();
    const stats: Record<string, { count: number; total: number }> = {};

    filtered.forEach(txn => {
      income += txn.total || 0;
      customers.add(txn.phoneNumber);
      (txn.items || []).forEach(item => {
        products[item.name] = (products[item.name] || 0) + item.quantity;
      });
      const method = txn.paymentMethod || "unknown";
      if (!stats[method]) stats[method] = { count: 0, total: 0 };
      stats[method].count++;
      stats[method].total += txn.total || 0;
    });

    return { 
      todayTransactions: filtered, 
      todayIncome: income, 
      todayProductsSold: products,
      customerCount: customers.size,
      paymentStats: stats
    };
  }, [transactions]);

  const getTotalItemsSold = () => {
    return Object.values(todayProductsSold).reduce((sum, qty) => sum + qty, 0);
  };

  const formatPhone = (num: string) => {
    const cleaned = (num || "").replace(/\D/g, '');
    const match = cleaned.match(/^(\d{3})(\d{3})(\d{4})$/);
    return match ? `${match[1]}-${match[2]}-${match[3]}` : num;
  };

  if (view === "offers") return <OfferManagement onBack={() => setView("dashboard")} />;
  if (view === "productOffers") return <ProductOfferManagement onBack={() => setView("dashboard")} />;
  if (view === "products") return <ProductManagement onBack={() => setView("dashboard")} />;
  if (view === "sales") return <SalesHistory onBack={() => setView("dashboard")} />;
  if (view === "payments") return <PendingPayments onBack={() => setView("dashboard")} />;

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-4">
              <Button variant="outline" size="sm" onClick={onBack}>
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back
              </Button>
              <Button variant="ghost" size="sm" onClick={onLogout} className="text-red-600 hover:bg-red-50">
                <LogOut className="w-4 h-4 mr-2" />
                Logout
              </Button>
            </div>
            <h1 className="text-3xl font-bold text-gray-900">Admin Dashboard</h1>
            <p className="text-gray-600">Performance for {new Date().toLocaleDateString()}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setView("sales")}><ReceiptText className="w-4 h-4 mr-2" />Sales</Button>
            <Button variant="outline" onClick={() => setView("payments")}><Wallet className="w-4 h-4 mr-2" />UPI Payments</Button>
            <Button variant="outline" onClick={() => setView("products")}><Package className="w-4 h-4 mr-2" />Inventory</Button>
            <Button variant="outline" onClick={() => setView("offers")}><Tag className="w-4 h-4 mr-2" />Offers</Button>
            <Button variant="outline" onClick={() => setView("productOffers")}><Gift className="w-4 h-4 mr-2" />Product Offers</Button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Today's Income</p>
                <p className="text-2xl font-bold">₹{todayIncome.toFixed(2)}</p>
              </div>
              <IndianRupee className="w-8 h-8 text-green-600" />
            </div>
          </Card>
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Transactions</p>
                <p className="text-2xl font-bold">{todayTransactions.length}</p>
              </div>
              <BarChart3 className="w-8 h-8 text-blue-600" />
            </div>
          </Card>
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Items Sold</p>
                <p className="text-2xl font-bold">{getTotalItemsSold()}</p>
              </div>
              <ShoppingBag className="w-8 h-8 text-purple-600" />
            </div>
          </Card>
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Customers</p>
                <p className="text-2xl font-bold">{customerCount}</p>
              </div>
              <Users className="w-8 h-8 text-orange-600" />
            </div>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="p-6">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2"><TrendingUp className="w-5 h-5" />Payment Methods (Today)</h2>
            {Object.keys(paymentStats).length === 0 ? (
              <p className="text-gray-500">No transactions today.</p>
            ) : (
              <div className="space-y-3">
                {Object.entries(paymentStats).map(([method, stat]) => (
                  <div key={method} className="flex items-center justify-between border-b pb-2">
                    <span className="capitalize font-medium">{method}</span>
                    <span className="text-gray-600">{stat.count} orders · ₹{stat.total.toFixed(2)}</span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-6">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2"><ShoppingBag className="w-5 h-5" />Top Products (Today)</h2>
            {Object.keys(todayProductsSold).length === 0 ? (
              <p className="text-gray-500">No products sold today.</p>
            ) : (
              <div className="space-y-3">
                {Object.entries(todayProductsSold).sort((a,b) => b[1]-a[1]).slice(0,8).map(([name, qty]) => (
                  <div key={name} className="flex items-center justify-between border-b pb-2">
                    <span className="font-medium">{name}</span>
                    <span className="text-gray-600">{qty} sold</span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <Card className="p-6 mt-6">
          <h2 className="text-lg font-semibold mb-4">Recent Transactions</h2>
          {transactions.length === 0 ? (
            <p className="text-gray-500">No transactions yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left border-b">
                    <th className="py-2">Time</th>
                    <th className="py-2">Phone</th>
                    <th className="py-2">Products</th>
                    <th className="py-2">Payment</th>
                    <th className="py-2">UTR</th>
                    <th className="py-2">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.slice(0, 10).map((t) => (
                    <tr key={t._id || t.id} className="border-b">
                      <td className="py-2">{new Date(t.date).toLocaleString()}</td>
                      <td className="py-2">{formatPhone(t.phoneNumber)}</td>
                      <td className="py-2">
                        {(t.items || []).map((i) => `${i.name} x${i.quantity}`).join(", ")}
                      </td>
                      <td className="py-2 capitalize">{t.paymentMethod}</td>
                      <td className="py-2 font-mono text-xs">{t.utrNumber || "-"}</td>
                      <td className="py-2 font-medium">₹{(t.total || 0).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
