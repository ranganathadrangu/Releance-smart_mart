import { useState } from "react";
import { Shield, Lock, Eye, EyeOff, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

interface AdminPasswordChangeProps {
  adminData: { phoneNumber: string; password?: string };
  onComplete: (newPassword: string) => void;
  onCancel: () => void;
}

export function AdminPasswordChange({ adminData, onComplete, onCancel }: AdminPasswordChangeProps) {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) { toast.error("Password must be at least 6 characters"); return; }
    if (newPassword !== confirmPassword) { toast.error("Passwords do not match"); return; }
    onComplete(newPassword);
  };

  const formattedPhone = adminData.phoneNumber.length === 10
    ? adminData.phoneNumber.replace(/(\d{3})(\d{3})(\d{4})/, "$1-$2-$3")
    : adminData.phoneNumber;

  return (
    <div className="min-h-[520px] bg-gray-50 flex items-center justify-center p-6">
      <Card className="w-full max-w-md p-6 bg-white border border-gray-200 shadow-sm">
        <button onClick={onCancel} className="flex items-center text-sm text-gray-500 hover:text-gray-800 mb-6">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </button>

        <div className="flex items-center gap-3 mb-6">
          <div className="flex items-center justify-center w-11 h-11 bg-gray-100 rounded-lg">
            <Shield className="w-6 h-6 text-gray-700" />
          </div>
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Change password</h2>
            <p className="text-sm text-gray-500">Account: {formattedPhone}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="newPassword">New password</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input id="newPassword" type={showPassword ? "text" : "password"} placeholder="Minimum 6 characters" value={newPassword} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNewPassword(e.target.value)} className="pl-10 pr-10 border-gray-300" required />
              <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700" tabIndex={-1}>
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="confirmPassword">Confirm new password</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input id="confirmPassword" type={showConfirmPassword ? "text" : "password"} placeholder="Re-enter password" value={confirmPassword} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setConfirmPassword(e.target.value)} className="pl-10 pr-10 border-gray-300" required />
              <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700" tabIndex={-1}>
                {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <p className="text-xs text-gray-500">Password is stored securely in MongoDB (hashed).</p>
          <Button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white">Update password</Button>
        </form>
      </Card>
    </div>
  );
}
