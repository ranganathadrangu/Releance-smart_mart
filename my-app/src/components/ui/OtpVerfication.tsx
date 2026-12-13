import React, { useState, useRef, useEffect } from "react";
import { Shield, ArrowLeft, Smartphone } from "lucide-react";
import { toast, Toaster } from "sonner";

interface OTPVerificationProps {
  phoneNumber: string;
  type: "user" | "admin-change";
  onVerify: (otp: string) => void;
  onBack: () => void;
}

export function OTPVerification({ phoneNumber, type, onVerify, onBack }: OTPVerificationProps) {
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const [timer, setTimer] = useState(30);
  const [canResend, setCanResend] = useState(false);

  useEffect(() => { setCanResend(timer === 0); }, [timer]);
  useEffect(() => {
    if (timer > 0) {
      const interval = setInterval(() => setTimer((prev) => prev - 1), 1000);
      return () => clearInterval(interval);
    }
  }, [timer]);

  const handleChange = (index: number, value: string) => {
    if (value.length > 1) value = value.slice(-1);
    if (!/^\d*$/.test(value)) return;
    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);
    if (value && index < 5) inputRefs.current[index + 1]?.focus();
    if (newOtp.every((d) => d !== "") && index === 5) setTimeout(() => onVerify(newOtp.join("")), 200);
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) inputRefs.current[index - 1]?.focus();
  };

  const handleResend = () => {
    setTimer(30);
    setCanResend(false);
    setOtp(["", "", "", "", "", ""]);
    inputRefs.current[0]?.focus();
    toast.success("A new code has been sent!");
  };

  const formatPhone = (phone: string) => phone.replace(/(\d{3})(\d{3})(\d{4})/, "$1-$2-$3");

  return (
    <div className="min-h-[520px] bg-gray-50 flex items-center justify-center p-6">
      <Toaster position="top-center" richColors />
      <div className="w-full max-w-md bg-white rounded-lg border border-gray-200 shadow-sm p-6">
        <button onClick={onBack} className="flex items-center text-sm text-gray-500 hover:text-gray-800 mb-6">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </button>

        <div className="flex items-center gap-3 mb-6">
          <div className={`flex items-center justify-center w-11 h-11 rounded-lg ${type === "admin-change" ? "bg-gray-100 text-gray-700" : "bg-blue-100 text-blue-600"}`}>
            <Smartphone className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Verify phone number</h2>
            <p className="text-sm text-gray-500">Code sent to <span className="text-gray-800 font-medium">{formatPhone(phoneNumber)}</span></p>
          </div>
        </div>

        <div className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Enter 6-digit code</label>
            <div className="flex justify-between gap-2">
              {otp.map((digit, index) => (
                <input
                  key={index}
                  ref={(el) => { inputRefs.current[index] = el; }}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handleChange(index, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(index, e)}
                  className="w-11 h-12 text-center text-lg font-semibold bg-white border border-gray-300 rounded-md focus:border-blue-500 focus:ring-2 focus:ring-blue-100 focus:outline-none"
                  autoFocus={index === 0}
                />
              ))}
            </div>
          </div>

          <div className="text-center">
            {canResend ? (
              <button onClick={handleResend} className="text-sm text-blue-600 hover:underline">Resend code</button>
            ) : (
              <p className="text-sm text-gray-500">Resend code in {timer}s</p>
            )}
          </div>

          <button
            onClick={() => onVerify(otp.join(""))}
            disabled={otp.some((digit) => digit === "")}
            className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Verify
          </button>

          <div className="bg-amber-50 border border-amber-200 rounded-md p-3 flex items-start gap-2">
            <Shield className="w-4 h-4 text-amber-600 mt-0.5" />
            <p className="text-xs text-amber-800">Demo mode: use code <span className="font-mono font-semibold">123456</span>.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
