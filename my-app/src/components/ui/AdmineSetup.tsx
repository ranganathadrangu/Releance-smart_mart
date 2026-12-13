import React, { useState } from "react";
import { Shield, Lock, Eye, EyeOff, ArrowLeft } from "lucide-react";
import { toast, Toaster } from "sonner";

interface AdminSetupProps {
  phoneNumber: string;
  onComplete: (password: string) => void;
  onBack: () => void;
}

export function AdminSetup({ phoneNumber, onComplete, onBack }: AdminSetupProps) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) { toast.error("Password must be at least 6 characters"); return; }
    if (password !== confirmPassword) { toast.error("Passwords do not match"); return; }
    onComplete(password);
  };

  const formattedPhone = phoneNumber.length === 10 ? phoneNumber.replace(/(\d{3})(\d{3})(\d{4})/, "$1-$2-$3") : phoneNumber;

  return (
    <div className="min-h-[520px] bg-gray-50 flex items-center justify-center p-6">
      <Toaster position="top-center" />
      <div className="w-full max-w-md bg-white rounded-lg border border-gray-200 shadow-sm p-6">
        <button onClick={onBack} className="flex items-center text-sm text-gray-500 hover:text-gray-800 mb-6">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </button>

        <div className="flex items-center gap-3 mb-6">
          <div className="flex items-center justify-center w-11 h-11 bg-gray-100 rounded-lg">
            <Shield className="w-6 h-6 text-gray-700" />
          </div>
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Admin setup</h2>
            <p className="text-sm text-gray-500">Create a password for {formattedPhone}</p>
          </div>
        </div>

        <form onSubmit={handlePasswordSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type={showPassword ? "text" : "password"}
                placeholder="Minimum 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-10 py-2.5 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                required
              />
              <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700">
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Confirm password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type={showConfirmPassword ? "text" : "password"}
                placeholder="Re-enter password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full pl-10 pr-10 py-2.5 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                required
              />
              <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700">
                {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2.5 rounded-md transition-colors">
            Complete setup
          </button>
          <p className="text-xs text-gray-500">Use at least 6 characters. Your password is stored securely in the database.</p>
        </form>
      </div>
    </div>
  );
}
