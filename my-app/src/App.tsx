import React, { useState, useEffect, Suspense } from "react";
import type { CartItem } from "./types/cart";
import { Toaster, toast } from "sonner";
import { api, PHONEPE_ORDER_STORAGE_KEY } from "./api";

// Lazy load components for faster initial load
const ScannerScreen = React.lazy(() => import("./components/ui/ScanaerScreen").then(module => ({ default: module.ScannerScreen })));
const PaymentScreen = React.lazy(() => import("./components/ui/PayamentScreen").then(module => ({ default: module.PaymentScreen })));
const ReceiptScreen = React.lazy(() => import("./components/ui/RecepeteScreen").then(module => ({ default: module.ReceiptScreen })));
const LoginScreen = React.lazy(() => import("./components/ui/LoginScreen").then(module => ({ default: module.LoginScreen })));
const OTPVerification = React.lazy(() => import("./components/ui/OtpVerfication").then(module => ({ default: module.OTPVerification })));
const AdminSetup = React.lazy(() => import("./components/ui/AdmineSetup").then(module => ({ default: module.AdminSetup })));
const AdminPasswordChange = React.lazy(() => import("./components/ui/AdminPasswordChange").then(module => ({ default: module.AdminPasswordChange })));
const AdminDashboard = React.lazy(() => import("./components/ui/AdminDashboard").then(module => ({ default: module.AdminDashboard })));

type Screen = "login" | "otp" | "admin-setup" | "scanner" | "payment" | "receipt" | "change-password" | "change-password-otp" | "dashboard";
type UserType = "user" | "admin" | null;

class AppErrorBoundary extends React.Component<{children: React.ReactNode}, {error: Error | null}> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("App boundary caught error", error, errorInfo);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen p-8 bg-red-50 text-red-900">
          <h1 className="text-2xl font-bold mb-4">Something went wrong</h1>
          <pre className="whitespace-pre-wrap bg-white p-4 rounded shadow">{this.state.error.stack || this.state.error.message}</pre>
        </div>
      );
    }
    return this.props.children;
  }
}

function App() {
  const [currentScreen, setCurrentScreen] = useState<Screen>("login");
  const [userType, setUserType] = useState<UserType>(null);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [subtotal, setSubtotal] = useState(0);
  const [gst, setGst] = useState(0);
  const [total, setTotal] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState("");
  const [offerCode, setOfferCode] = useState("");
  const [discount, setDiscount] = useState(0);
  const [phonepeOrderId, setPhonepeOrderId] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("phonepe") !== "return") return;

    const orderId = params.get("orderId") || "";
    const raw = sessionStorage.getItem(PHONEPE_ORDER_STORAGE_KEY);
    window.history.replaceState({}, "", window.location.pathname);

    if (!orderId || !raw) return;

    try {
      const saved = JSON.parse(raw) as {
        merchantOrderId?: string;
        cart?: CartItem[];
        subtotal?: number;
        gst?: number;
        total?: number;
        discount?: number;
        offerCode?: string;
        phoneNumber?: string;
      };
      if (saved.merchantOrderId !== orderId) return;

      setCart(saved.cart || []);
      setSubtotal(saved.subtotal || 0);
      setGst(saved.gst || 0);
      setTotal(saved.total || 0);
      setDiscount(saved.discount || 0);
      setOfferCode(saved.offerCode || "");
      if (saved.phoneNumber) setPhoneNumber(saved.phoneNumber);
      setPhonepeOrderId(orderId);
      setCurrentScreen("payment");
      toast.info("Confirming your payment with PhonePe...");
    } catch {
      // ignore malformed saved order
    }
  }, []);

  const handleUserLogin = (phone: string) => {
    setPhoneNumber(phone);
    setUserType("user");
    setCurrentScreen("otp");
    toast.success("OTP sent to your phone!");
  };

  const handleAdminLogin = async (phone: string, password: string) => {
    try {
      const { exists } = await api.adminExists(phone);
      if (!exists) {
        setPhoneNumber(phone);
        setUserType("admin");
        setCurrentScreen("admin-setup");
        toast.info("Complete admin setup to continue");
        return;
      }
      await api.adminLogin(phone, password);
      setPhoneNumber(phone);
      setUserType("admin");
      setCurrentScreen("dashboard");
      toast.success("Admin login successful!");
    } catch (err: any) {
      toast.error(err.message || "Invalid credentials!");
    }
  };

  const handleOTPVerify = (otp: string) => {
    if (otp === "123456") {
      setCurrentScreen("scanner");
      toast.success(`${userType === "user" ? "Customer" : "Admin"} login successful!`);
    } else {
      toast.error("Invalid OTP. Use 123456 for demo");
    }
  };

  const handleAdminSetup = async (password: string) => {
    if (!phoneNumber) {
      toast.error("Phone number missing. Please restart.");
      setCurrentScreen("login");
      return;
    }
    try {
      await api.adminSetup(phoneNumber, password);
      setCurrentScreen("dashboard");
      toast.success("Admin setup completed!");
    } catch (err: any) {
      toast.error(err.message || "Setup failed");
    }
  };

  const handleProceedToPayment = (
    cartItems: CartItem[],
    calcSubtotal: number,
    calcGst: number,
    calcTotal: number,
    offer?: string,
    discountAmt?: number
  ) => {
    setCart(cartItems);
    setSubtotal(calcSubtotal);
    setGst(calcGst);
    setTotal(calcTotal);
    setOfferCode(offer || "");
    setDiscount(discountAmt || 0);
    setCurrentScreen("payment");
  };

  const handlePaymentComplete = async (method: string, utrNumber?: string) => {
    const transaction = {
      phoneNumber,
      items: cart.map(item => ({ name: item.name, quantity: item.quantity, price: item.price, barcode: item.barcode })),
      subtotal,
      gst,
      total,
      paymentMethod: method,
      utrNumber: utrNumber || "",
      discount,
      offerCode,
      date: new Date().toISOString(),
    };
    try {
      await api.createTransaction(transaction);
      setPaymentMethod(method);
      setCurrentScreen("receipt");
    } catch (err) {
      console.error("Failed to save transaction:", err);
      toast.error(err instanceof Error ? err.message : "Could not save the sale. Please try again.");
      throw err;
    }
  };

  const handlePaymentVerified = (method = "upi") => {
    setPaymentMethod(method);
    setPhonepeOrderId(null);
    sessionStorage.removeItem(PHONEPE_ORDER_STORAGE_KEY);
    setCurrentScreen("receipt");
  };

  const handlePhonePeFailed = (message: string) => {
    setPhonepeOrderId(null);
    sessionStorage.removeItem(PHONEPE_ORDER_STORAGE_KEY);
    setCurrentScreen("payment");
    toast.error(message || "Payment was not completed. Please try again.");
  };

  const handleStartNew = () => {
    setCart([]);
    setSubtotal(0);
    setGst(0);
    setTotal(0);
    setPaymentMethod("");
    setOfferCode("");
    setDiscount(0);
    setPhonepeOrderId(null);
    sessionStorage.removeItem(PHONEPE_ORDER_STORAGE_KEY);
    setCurrentScreen("scanner");
  };

  const handleLogout = () => {
    setUserType(null);
    setPhoneNumber("");
    setCart([]);
    setCurrentScreen("login");
    toast.success("Logged out successfully");
  };

  const handlePasswordChangeOTPVerify = (otp: string) => {
    if (otp === "123456") {
      setCurrentScreen("change-password");
    } else {
      toast.error("Invalid OTP.");
    }
  };

  const handlePasswordChangeComplete = async (newPassword: string) => {
    try {
      await api.adminChangePassword(phoneNumber, newPassword);
      setCurrentScreen("scanner");
      toast.success("Password updated!");
    } catch (err: any) {
      toast.error(err.message || "Failed to update password");
    }
  };

  return (
    <AppErrorBoundary>
      <div className="app-shell">
        <div className="app-container">
          <header className="app-header">
            <div className="app-brand">
              <img
                className="app-logo"
                src="/logo.png"
                alt="SmartMart logo"
                onError={(e) => {
                  const img = e.target as HTMLImageElement;
                  if (img.src.endsWith("/logo.png")) {
                    img.src = "/logo.jpg";
                    return;
                  }
                  if (img.src.endsWith("/logo.jpg")) {
                    img.src = "/smartmart-logo.svg";
                    return;
                  }
                }}
              />
              <div>
                <h1>SmartMart Self-Service Checkout</h1>
                <p>Fast, clean and responsive checkout flow</p>
              </div>
            </div>
          </header>
          <main className="app-main">
            <Suspense fallback={<div className="loading-spinner">Loading...</div>}>
              {currentScreen === "login" && <LoginScreen onUserLogin={handleUserLogin} onAdminLogin={handleAdminLogin} />}
              {currentScreen === "otp" && <OTPVerification phoneNumber={phoneNumber} type="user" onVerify={handleOTPVerify} onBack={() => setCurrentScreen("login")} />}
              {currentScreen === "admin-setup" && <AdminSetup phoneNumber={phoneNumber} onComplete={handleAdminSetup} onBack={() => setCurrentScreen("login")} />}
              {currentScreen === "scanner" && (
                <ScannerScreen 
                  onProceedToPayment={handleProceedToPayment} 
                  onLogout={handleLogout} 
                  onViewDashboard={userType === "admin" ? () => setCurrentScreen("dashboard") : undefined} 
                  userType={userType} 
                  phoneNumber={phoneNumber}
                />
              )}
              {currentScreen === "payment" && <PaymentScreen cart={cart} subtotal={subtotal} gst={gst} total={total} phoneNumber={phoneNumber} discount={discount} offerCode={offerCode} phonepeOrderId={phonepeOrderId || undefined} onPaymentComplete={handlePaymentComplete} onPaymentVerified={handlePaymentVerified} onPhonePeFailed={handlePhonePeFailed} onBack={() => setCurrentScreen("scanner")} />}
              {currentScreen === "receipt" && <ReceiptScreen cart={cart} subtotal={subtotal} gst={gst} total={total} paymentMethod={paymentMethod} discount={discount} offerCode={offerCode} onStartNew={handleStartNew} />}
              {currentScreen === "change-password-otp" && <OTPVerification phoneNumber={phoneNumber} type="admin-change" onVerify={handlePasswordChangeOTPVerify} onBack={() => setCurrentScreen("scanner")} />}
              {currentScreen === "change-password" && <AdminPasswordChange adminData={{ phoneNumber, password: "" }} onComplete={handlePasswordChangeComplete} onCancel={() => setCurrentScreen("scanner")} />}
              {currentScreen === "dashboard" && <AdminDashboard onBack={() => setCurrentScreen("scanner")} onLogout={handleLogout} />}
            </Suspense>
          </main>
          <footer className="app-footer">
            <Toaster />
          </footer>
        </div>
      </div>
    </AppErrorBoundary>
  );
}

export default App;

