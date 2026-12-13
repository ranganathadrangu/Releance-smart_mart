import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, IndianRupee, RefreshCw, ShoppingBag, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "./button";
import { Card } from "./card";
import { Input } from "./input";
import { api } from "../../api";

interface TransactionItem {
  name: string;
  quantity: number;
  price: number;
  barcode?: string;
}

interface Transaction {
  _id?: string;
  id?: string;
  date: string;
  phoneNumber: string;
  items: TransactionItem[];
  total: number;
  paymentMethod: string;
  utrNumber?: string;
}

interface SalesHistoryProps {
  onBack: () => void;
}

const formatPhone = (num: string) => {
  const cleaned = (num || "").replace(/\D/g, "");
  const match = cleaned.match(/^(\d{3})(\d{3})(\d{4})$/);
  return match ? `${match[1]}-${match[2]}-${match[3]}` : num || "Unknown";
};

export function SalesHistory({ onBack }: SalesHistoryProps) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const loadSales = async () => {
    try {
      setLoading(true);
      const data = await api.getTransactions();
      setTransactions(data);
    } catch {
      toast.error("Failed to load sales");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSales();
  }, []);

  const rows = useMemo(() => {
    return transactions.flatMap((txn) =>
      (txn.items || []).map((item, index) => ({
        key: `${txn._id || txn.id || "txn"}-${item.barcode || item.name}-${index}`,
        date: txn.date,
        phone: txn.phoneNumber,
        product: item.name,
        barcode: item.barcode || "-",
        quantity: item.quantity,
        price: item.price,
        lineTotal: item.price * item.quantity,
        paymentMethod: txn.paymentMethod,
        orderTotal: txn.total,
        utrNumber: txn.utrNumber || "-",
      }))
    );
  }, [transactions]);

  const customers = useMemo(() => {
    const map = new Map<string, { phone: string; orders: number; items: number; total: number; utrs: string[]; lastDate: string }>();
    transactions.forEach((txn) => {
      const key = txn.phoneNumber || "unknown";
      const items = (txn.items || []).reduce((sum, item) => sum + Number(item.quantity || 0), 0);
      const existing = map.get(key);
      if (existing) {
        existing.orders += 1;
        existing.items += items;
        existing.total += Number(txn.total || 0);
        if (txn.utrNumber) existing.utrs.push(txn.utrNumber);
        if (new Date(txn.date) > new Date(existing.lastDate)) existing.lastDate = txn.date;
      } else {
        map.set(key, {
          phone: key,
          orders: 1,
          items,
          total: Number(txn.total || 0),
          utrs: txn.utrNumber ? [txn.utrNumber] : [],
          lastDate: txn.date,
        });
      }
    });
    return [...map.values()].sort((a, b) => b.total - a.total);
  }, [transactions]);

  const filteredRows = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((row) =>
      [row.product, row.barcode, row.phone, row.paymentMethod, row.utrNumber]
        .join(" ")
        .toLowerCase()
        .includes(term)
    );
  }, [rows, search]);

  const stats = useMemo(() => {
    const revenue = filteredRows.reduce((sum, row) => sum + row.lineTotal, 0);
    const itemsSold = filteredRows.reduce((sum, row) => sum + row.quantity, 0);
    const customers = new Set(filteredRows.map((row) => row.phone));
    return { revenue, itemsSold, customers: customers.size, orders: new Set(filteredRows.map((row) => row.date + row.phone)).size };
  }, [filteredRows]);

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <Button variant="outline" size="sm" onClick={onBack} className="mb-3">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
            <h1 className="text-2xl font-bold">Sales History</h1>
            <p className="text-gray-600">Every sold product is mapped to the customer who bought it.</p>
          </div>
          <Button variant="outline" onClick={loadSales} disabled={loading}>
            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <Card className="p-5 flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Sales Revenue</p>
              <p className="text-2xl font-bold">₹{stats.revenue.toFixed(2)}</p>
            </div>
            <IndianRupee className="w-8 h-8 text-green-600" />
          </Card>
          <Card className="p-5 flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Items Sold</p>
              <p className="text-2xl font-bold">{stats.itemsSold}</p>
            </div>
            <ShoppingBag className="w-8 h-8 text-purple-600" />
          </Card>
          <Card className="p-5 flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Customers</p>
              <p className="text-2xl font-bold">{stats.customers}</p>
            </div>
            <Users className="w-8 h-8 text-orange-600" />
          </Card>
        </div>

        <Card className="p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4">Customers (from database)</h2>
          {loading ? (
            <p className="text-gray-500">Loading customers...</p>
          ) : customers.length === 0 ? (
            <p className="text-gray-500">No customer purchases yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left border-b">
                    <th className="py-2">Phone Number</th>
                    <th className="py-2">Orders</th>
                    <th className="py-2">Products Purchased</th>
                    <th className="py-2">Total Spent</th>
                    <th className="py-2">UTR Numbers</th>
                    <th className="py-2">Last Purchase</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map((customer) => (
                    <tr key={customer.phone} className="border-b align-top">
                      <td className="py-2 font-medium">{formatPhone(customer.phone)}</td>
                      <td className="py-2">{customer.orders}</td>
                      <td className="py-2">{customer.items}</td>
                      <td className="py-2 font-semibold">₹{customer.total.toFixed(2)}</td>
                      <td className="py-2 font-mono text-xs">
                        {customer.utrs.length > 0 ? customer.utrs.join(", ") : "-"}
                      </td>
                      <td className="py-2 whitespace-nowrap">{new Date(customer.lastDate).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card className="p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="text-lg font-semibold">Sold Products</h2>
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search product, barcode, phone or UTR..."
              className="max-w-xs"
            />
          </div>

          {loading ? (
            <p className="text-gray-500">Loading sales...</p>
          ) : filteredRows.length === 0 ? (
            <p className="text-gray-500">No sales found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left border-b">
                    <th className="py-2">Date</th>
                    <th className="py-2">Customer</th>
                    <th className="py-2">Product</th>
                    <th className="py-2">Barcode</th>
                    <th className="py-2">Qty</th>
                    <th className="py-2">Unit Price</th>
                    <th className="py-2">Line Total</th>
                    <th className="py-2">Payment</th>
                    <th className="py-2">UTR</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.map((row) => (
                    <tr key={row.key} className="border-b">
                      <td className="py-2 whitespace-nowrap">{new Date(row.date).toLocaleString()}</td>
                      <td className="py-2">{formatPhone(row.phone)}</td>
                      <td className="py-2 font-medium">{row.product}</td>
                      <td className="py-2 font-mono text-xs">{row.barcode}</td>
                      <td className="py-2">{row.quantity}</td>
                      <td className="py-2">₹{row.price.toFixed(2)}</td>
                      <td className="py-2 font-semibold">₹{row.lineTotal.toFixed(2)}</td>
                      <td className="py-2 capitalize">{row.paymentMethod}</td>
                      <td className="py-2 font-mono text-xs">{row.utrNumber}</td>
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
