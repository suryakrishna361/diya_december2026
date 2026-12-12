import { useState } from "react";
import { Link, useLocation } from "wouter";
import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import api from "@/lib/axios";

type Step = "phone" | "otp" | "password";

export default function ForgotPasswordPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [otpHint, setOtpHint] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone.trim()) return;
    setLoading(true);
    try {
      const res = await api.post("/auth/send-otp", { phone: phone.trim() });
      const hint = res.data?.otp ?? res.data?.data?.otp ?? null;
      setOtpHint(hint ? String(hint) : null);
      setStep("otp");
      toast({ title: "OTP sent", description: "Enter the OTP to continue." });
    } catch (err: any) {
      toast({
        title: "Failed to send OTP",
        description: err?.response?.data?.message || "Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otp.trim()) return;
    setLoading(true);
    try {
      await api.post("/auth/verify-otp", { phone: phone.trim(), otp: otp.trim() });
      setStep("password");
    } catch (err: any) {
      toast({
        title: "Invalid OTP",
        description: err?.response?.data?.message || "Please check and try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast({ title: "Passwords do not match", variant: "destructive" });
      return;
    }
    if (newPassword.length < 6) {
      toast({ title: "Password must be at least 6 characters", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      await api.post("/auth/set-password", { phone: phone.trim(), newPassword });
      toast({ title: "Password updated", description: "You can now log in with your new password." });
      setLocation("/login");
    } catch (err: any) {
      toast({
        title: "Failed to set password",
        description: err?.response?.data?.message || "Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4">
      <div className="mb-8 text-center">
        <div className="inline-flex items-center justify-center h-16 w-16 rounded-2xl bg-white shadow-sm border mb-4 text-4xl">
          🪔
        </div>
        <h1 className="text-3xl font-display font-bold text-gray-900">Diya</h1>
        <p className="text-gray-500 mt-2">Reset your password</p>
      </div>

      <Card className="w-full max-w-md border-gray-200 shadow-xl">
        <CardHeader className="pb-2 text-center">
          <CardTitle className="text-2xl font-bold">
            {step === "phone" && "Forgot Password"}
            {step === "otp" && "Enter OTP"}
            {step === "password" && "Set New Password"}
          </CardTitle>
          <p className="text-sm text-gray-500">
            {step === "phone" && "Enter your registered mobile number"}
            {step === "otp" && `OTP sent to +91 ${phone}`}
            {step === "password" && "Choose a strong password"}
          </p>
        </CardHeader>

        <CardContent className="p-6 pt-4">
          {step === "phone" && (
            <form onSubmit={handleSendOtp} className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">Mobile Number</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 border-r pr-2 text-sm">
                    +91
                  </span>
                  <Input
                    type="tel"
                    placeholder="eg : 9876543210"
                    className="pl-14 h-11"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                  />
                </div>
              </div>
              <Button type="submit" className="w-full h-11 bg-primary" disabled={loading}>
                {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Send OTP
              </Button>
            </form>
          )}

          {step === "otp" && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              {otpHint && (
                <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800">
                  Demo OTP: <strong>{otpHint}</strong>
                </div>
              )}
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">OTP</label>
                <Input
                  type="text"
                  inputMode="numeric"
                  placeholder="Enter 6-digit OTP"
                  className="h-11 tracking-widest text-center text-lg"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                  required
                />
              </div>
              <Button type="submit" className="w-full h-11 bg-primary" disabled={loading}>
                {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Verify OTP
              </Button>
              <Button
                type="button"
                variant="link"
                className="w-full text-gray-500"
                onClick={() => setStep("phone")}
              >
                <ArrowLeft className="mr-1 h-4 w-4" /> Change number
              </Button>
            </form>
          )}

          {step === "password" && (
            <form onSubmit={handleSetPassword} className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">New Password</label>
                <Input
                  type="password"
                  placeholder="Min. 6 characters"
                  className="h-11"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  minLength={6}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">Confirm Password</label>
                <Input
                  type="password"
                  placeholder="Re-enter password"
                  className="h-11"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" className="w-full h-11 bg-primary" disabled={loading}>
                {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Update Password
              </Button>
            </form>
          )}

          <div className="mt-6 text-center">
            <Link href="/login">
              <Button variant="link" className="text-gray-500">
                <ArrowLeft className="mr-1 h-4 w-4" /> Back to Login
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
