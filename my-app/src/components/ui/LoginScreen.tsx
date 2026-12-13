import { useState } from "react";
import { ShoppingCart, User, Shield, Phone, ArrowLeft, Key } from "lucide-react";
import { toast, Toaster } from "sonner";

interface LoginScreenProps {
  onUserLogin: (phoneNumber: string) => void;
  onAdminLogin: (phoneNumber: string, password: string) => void;
}

export function LoginScreen({ onUserLogin, onAdminLogin }: LoginScreenProps) {
  const [loginType, setLoginType] = useState<"user" | "admin" | null>(null);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");

  const handleUserLogin = () => {
    if (!phoneNumber || phoneNumber.length < 10) {
      toast.error("Please enter a valid 10-digit phone number");
      return;
    }
    onUserLogin(phoneNumber);
  };

  const handleAdminLogin = () => {
    if (!phoneNumber || phoneNumber.length < 10) {
      toast.error("Please enter a valid 10-digit phone number");
      return;
    }
    // Password may be empty on first-time setup; App checks MongoDB and routes accordingly.
    onAdminLogin(phoneNumber, password);
  };

  if (!loginType) {
    return (
      <div className="min-h-[520px] bg-gray-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-14 h-14 bg-blue-600 rounded-xl mb-4">
              <ShoppingCart className="w-7 h-7 text-white" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-1">SmartMart</h2>
            <p className="text-gray-500 text-sm">Self-service checkout</p>
          </div>

          <div className="space-y-3">
            <button
              onClick={() => setLoginType("user")}
              className="w-full bg-white border border-gray-200 hover:border-blue-500 hover:bg-blue-50 p-5 rounded-lg transition-colors text-left"
            >
              <div className="flex items-center gap-4">
                <div className="flex items-center justify-center w-11 h-11 bg-blue-100 rounded-lg">
                  <User className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-gray-900">Customer</h3>
                  <p className="text-gray-500 text-sm">Scan items and pay</p>
                </div>
              </div>
            </button>

            <button
              onClick={() => setLoginType("admin")}
              className="w-full bg-white border border-gray-200 hover:border-blue-500 hover:bg-blue-50 p-5 rounded-lg transition-colors text-left"
            >
              <div className="flex items-center gap-4">
                <div className="flex items-center justify-center w-11 h-11 bg-gray-100 rounded-lg">
                  <Shield className="w-6 h-6 text-gray-700" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-gray-900">Staff / Admin</h3>
                  <p className="text-gray-500 text-sm">Manage store and view reports</p>
                </div>
              </div>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isAdmin = loginType === "admin";

  return (
    <div className="min-h-[520px] bg-gray-50 flex items-center justify-center p-6">
      <Toaster position="top-center" richColors />
      <div className="w-full max-w-md bg-white rounded-lg border border-gray-200 shadow-sm p-6">
        <button
          onClick={() => setLoginType(null)}
          className="flex items-center text-sm text-gray-500 hover:text-gray-800 mb-6"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </button>

        <div className="flex items-center gap-3 mb-6">
          <div className={`flex items-center justify-center w-11 h-11 rounded-lg ${isAdmin ? "bg-gray-100 text-gray-700" : "bg-blue-100 text-blue-600"}`}>
            {isAdmin ? <Shield className="w-6 h-6" /> : <User className="w-6 h-6" />}
          </div>
          <div>
            <h2 className="text-xl font-semibold text-gray-900">{isAdmin ? "Admin login" : "Customer login"}</h2>
            <p className="text-sm text-gray-500">{isAdmin ? "Sign in with your admin account" : "Enter your phone number to continue"}</p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Phone number</label>
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="tel"
                placeholder="10-digit phone number"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, "").slice(0, 10))}
                className="w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>

          {isAdmin && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
              <div className="relative">
                <Key className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="password"
                  placeholder="Enter password (leave blank for first-time setup)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <p className="mt-1 text-xs text-gray-500">First time? Enter phone number and continue to set a password.</p>
            </div>
          )}

          <button
            onClick={isAdmin ? handleAdminLogin : handleUserLogin}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2.5 rounded-md transition-colors"
          >
            {isAdmin ? "Continue" : "Send OTP"}
          </button>
        </div>
      </div>
    </div>
  );
}
