import api from "@/lib/axios";
import { supabase } from "@/lib/supabase";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import {
  ArrowLeft,
  Loader2,
  Eye,
  EyeOff,
  Mail,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { WHOLESALER_BUSINESS_TYPES } from "@/lib/businessTypes";
import { cn } from "@/lib/utils";
import { useIndiaPostTerritory } from "@/hooks/useIndiaPostTerritory";
import { getGstinValidationError, normalizeGstin } from "@/lib/gstin";

export default function SignupFlow() {
  const [step, setStep] = useState(1);
  const [location, setLocation] = useLocation();
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const [businessType, setBusinessType] = useState("");

  // Step 1: Owner Details
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [agreedLegal, setAgreedLegal] = useState(false);

  // Email OTP state
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [emailOtpDigits, setEmailOtpDigits] = useState(["", "", "", "", "", ""]);
  const [sendOtpLoading, setSendOtpLoading] = useState(false);
  const [verifyOtpLoading, setVerifyOtpLoading] = useState(false);
  const [otpError, setOtpError] = useState("");
  const [resendSeconds, setResendSeconds] = useState(0);
  const [supabaseToken, setSupabaseToken] = useState<string | null>(null);
  const [emailVerifiedByBackend, setEmailVerifiedByBackend] = useState(false);
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  type Step1Field = "fullName" | "email" | "mobile" | "password" | "agreedLegal";
  const [touchedStep1, setTouchedStep1] = useState<Record<Step1Field, boolean>>({
    fullName: false,
    email: false,
    mobile: false,
    password: false,
    agreedLegal: false,
  });

  const nameError = (() => {
    const v = fullName.trim();
    if (!v) return "Please enter your full name.";
    if (!/^[A-Za-z ]+$/.test(v)) return "Name can contain only alphabets and spaces.";
    return "";
  })();

  const emailError = (() => {
    const v = email.trim();
    if (!v) return "Please enter your email address.";
    // Practical email check (not overly strict)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return "Please enter a valid email (e.g., abc@domain.com).";
    return "";
  })();

  const phoneDigits = mobile.replace(/\D/g, "");
  const mobileError = (() => {
    if (!phoneDigits) return "Please enter your mobile number.";
    if (phoneDigits.length !== 10) return "Enter a valid 10-digit phone number.";
    return "";
  })();

  const passwordError = (() => {
    const v = password;
    if (!v) return "Please set a password.";
    if (v.length < 8) return "Password must be at least 8 characters long.";
    if (!/[A-Z]/.test(v)) return "Password must include at least one uppercase letter (A–Z).";
    if (!/[a-z]/.test(v)) return "Password must include at least one lowercase letter (a–z).";
    if (!/[0-9]/.test(v)) return "Password must include at least one number (0–9).";
    if (!/[^A-Za-z0-9]/.test(v)) return "Password must include at least one special character (e.g., !@#).";
    return "";
  })();

  const emailOtp = emailOtpDigits.join("");
  // Email is verified when supabaseToken is present OR our backend verified it
  const emailVerified = !!supabaseToken || emailVerifiedByBackend;

  const step1Valid =
    !nameError && !emailError && !mobileError && !passwordError && emailVerified && agreedLegal;

  const markStep1Touched = (...fields: Step1Field[]) => {
    setTouchedStep1((prev) => {
      const next = { ...prev };
      fields.forEach((f) => (next[f] = true));
      return next;
    });
  };

  // Step 3: Business Details
  const [businessName, setBusinessName] = useState("");
  const [gstin, setGstin] = useState("");
  const {
    pincodeDigits,
    setPincodeDigits,
    pinLoading,
    pinApiError,
    postOfficeSuggestions,
    postOfficeOpen,
    setPostOfficeOpen,
    selectedPostOffice,
    setSelectedPostOffice,
    districtHint,
    inferredState,
  } = useIndiaPostTerritory();
  const [fullAddress, setFullAddress] = useState("");

  type Step3Field = "businessName" | "gstin" | "pincode" | "cityTown" | "state";
  const [touchedStep3, setTouchedStep3] = useState<Record<Step3Field, boolean>>({
    businessName: false,
    gstin: false,
    pincode: false,
    cityTown: false,
    state: false,
  });

  const businessNameTrim = businessName.trim();
  const businessNameError = (() => {
    if (!businessNameTrim) return "Business name is required.";
    if (businessNameTrim.length < 3 || businessNameTrim.length > 100) return "Business name must be 3–100 characters.";
    // Allow alphabets, numbers, spaces, and common symbols (& . , -)
    if (!/^[A-Za-z0-9&.,\- ]+$/.test(businessNameTrim)) {
      return "Use only letters, numbers, spaces, and symbols: & . , -";
    }
    // Prevent only numbers/symbols; require at least one alphabet
    if (!/[A-Za-z]/.test(businessNameTrim)) return "Business name must include at least one letter.";
    return "";
  })();

  const gstinTrim = normalizeGstin(gstin);
  const gstinError = getGstinValidationError(gstin);

  const pincodeError = (() => {
    if (!pincodeDigits) return "Pincode is required.";
    if (!/^\d{6}$/.test(pincodeDigits)) return "Pincode must be exactly 6 digits.";
    return "";
  })();

  const territoryTrim = selectedPostOffice.trim();
  const cityTownError = (() => {
    if (pincodeDigits.length !== 6 || pinApiError || pinLoading) return "";
    if (!territoryTrim) return "Select City / Town from the list.";
    return "";
  })();

  const stateTrim = inferredState.trim();
  const stateError = (() => {
    if (!stateTrim) return "State is required.";
    return "";
  })();

  const step3Valid =
    !businessNameError &&
    !gstinError &&
    !pincodeError &&
    pincodeDigits.length === 6 &&
    !pinLoading &&
    !pinApiError &&
    !cityTownError &&
    !stateError &&
    !!territoryTrim;

  const markStep3Touched = (...fields: Step3Field[]) => {
    setTouchedStep3((prev) => {
      const next = { ...prev };
      fields.forEach((f) => (next[f] = true));
      return next;
    });
  };

  // Payment setup removed from signup flow.

  const nextStep = () => {
    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
      setStep(step + 1);
    }, 600);
  };

  const prevStep = () => setStep(step - 1);

  const sendEmailOtp = async () => {
    markStep1Touched("email");
    if (emailError) {
      toast({ title: "Invalid email", description: emailError, variant: "destructive" });
      return;
    }
    if (passwordError) {
      markStep1Touched("password");
      toast({ title: "Set a valid password first", description: passwordError, variant: "destructive" });
      return;
    }
    if (sendOtpLoading || resendSeconds > 0) return;

    setSendOtpLoading(true);
    setOtpError("");
    setDevOtp(null);
    try {
      const res = await api.post("/auth/send-email-otp", { email: email.trim() });
      const otp: string = res.data?.otp;
      setDevOtp(otp);
      setEmailOtpSent(true);
      setEmailOtpDigits(["", "", "", "", "", ""]);
      setEmailVerifiedByBackend(false);
      setSupabaseToken(null);
      setResendSeconds(60);
      toast({ title: "OTP generated", description: "Enter the code shown below." });
      setTimeout(() => otpRefs.current[0]?.focus(), 100);
    } catch (err: any) {
      toast({ title: "Could not send OTP", description: err?.response?.data?.message || String(err), variant: "destructive" });
    } finally {
      setSendOtpLoading(false);
    }
  };

  const resendEmailOtp = async () => {
    if (sendOtpLoading || resendSeconds > 0) return;
    setSendOtpLoading(true);
    setOtpError("");
    setDevOtp(null);
    try {
      const res = await api.post("/auth/send-email-otp", { email: email.trim() });
      const otp: string = res.data?.otp;
      setDevOtp(otp);
      setEmailOtpDigits(["", "", "", "", "", ""]);
      setEmailVerifiedByBackend(false);
      setSupabaseToken(null);
      setResendSeconds(60);
      toast({ title: "New OTP generated", description: "Enter the new code shown below." });
      setTimeout(() => otpRefs.current[0]?.focus(), 100);
    } catch (err: any) {
      toast({ title: "Could not resend", description: err?.response?.data?.message || String(err), variant: "destructive" });
    } finally {
      setSendOtpLoading(false);
    }
  };

  const verifyEmailOtp = async () => {
    if (emailOtp.length !== 6) {
      setOtpError("Enter all 6 digits.");
      return;
    }
    setVerifyOtpLoading(true);
    setOtpError("");
    try {
      const res = await api.post("/auth/verify-email-otp", { email: email.trim(), otp: emailOtp });
      if (res.data?.success) {
        setEmailVerifiedByBackend(true);
        setDevOtp(null);
        toast({ title: "Email verified ✓", description: "You can now continue.", className: "bg-green-50 border-green-200 text-green-800" });
      } else {
        setOtpError("Incorrect or expired code. Try again or resend.");
      }
    } catch {
      setOtpError("Incorrect or expired code. Try again or resend.");
    } finally {
      setVerifyOtpLoading(false);
    }
  };

  const handleOtpDigit = (index: number, value: string) => {
    const digit = value.replace(/\D/g, "").slice(-1);
    const next = [...emailOtpDigits];
    next[index] = digit;
    setEmailOtpDigits(next);
    setOtpError("");
    setSupabaseToken(null);
    setEmailVerifiedByBackend(false);
    if (digit && index < 5) setTimeout(() => otpRefs.current[index + 1]?.focus(), 0);
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && !emailOtpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (pasted.length === 6) {
      setEmailOtpDigits(pasted.split(""));
      otpRefs.current[5]?.focus();
    }
  };

  // Resend countdown
  useEffect(() => {
    if (resendSeconds <= 0) return;
    const id = window.setInterval(() => setResendSeconds((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => window.clearInterval(id);
  }, [resendSeconds]);

  const submitRegistration = async () => {
    const territory = selectedPostOffice.trim();
    if (!territory) {
      toast({
        title: "City / Town required",
        description: "Choose a post office for your pincode.",
        variant: "destructive",
      });
      return;
    }
    if (!businessType) {
      toast({
        title: "Business type required",
        description: "Please go back and select your business type.",
        variant: "destructive",
      });
      return;
    }
    const payload = {
      fullName,
      email,
      mobile: phoneDigits,
      password,
      businessType,
      businessName: businessNameTrim,
      gstin: gstinTrim,
      pincode: pincodeDigits,
      region: territory,
      city: territory,
      state: stateTrim,
      fullAddress,
      supabaseToken,
    };

    try {
      // const res = await fetch("http://localhost:8081/api/auth/register", {
      //   method: "POST",
      //   headers: { "Content-Type": "application/json" },
      //   body: JSON.stringify(payload)
      // });

      // const data = await res.json();

      const res = await api.post("/auth/register", payload);
const data = res.data;

      if (!data.success) {
        toast({
          title: "Signup Failed",
          description: data.message,
          variant: "destructive"
        });
        return;
      }

      toast({ title: "Success", description: "Account created successfully!" });
      setLocation("/login");

    } catch (err: any) {
      const msg: string = err?.response?.data?.message || err?.message || "";
      const isAlreadyExists =
        msg.toLowerCase().includes("already") ||
        msg.toLowerCase().includes("exists") ||
        msg.toLowerCase().includes("duplicate") ||
        err?.response?.status === 409;
      toast({
        title: isAlreadyExists ? "Account Already Exists" : "Signup Failed",
        description: isAlreadyExists
          ? "An account with this phone number or email already exists. Please login instead."
          : msg || "Please try again.",
        variant: "destructive",
      });
    }
  };

  const renderStep = () => {
    switch (step) {
      case 1: // Owner Details + Email OTP
        return (
          <div className="space-y-5 animate-in fade-in slide-in-from-right-8 duration-500">
            <div className="text-center mb-6">
              <h2 className="text-2xl font-display font-bold text-gray-900">Create your account</h2>
              <p className="text-gray-500 mt-1">Digitize orders, payments, and retailers effortlessly.</p>
            </div>

            <div className="space-y-4">
              {/* Full Name */}
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-gray-700">Full Name</label>
                <Input
                  value={fullName}
                  onChange={(e) => { setFullName(e.target.value); if (touchedStep1.fullName) markStep1Touched("fullName"); }}
                  onBlur={() => markStep1Touched("fullName")}
                  placeholder="Enter your name"
                  className="h-11"
                  disabled={emailVerified}
                />
                {touchedStep1.fullName && nameError && <p className="text-xs text-red-600">{nameError}</p>}
              </div>

              {/* Email + Send OTP */}
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-gray-700">Email Address</label>
                <div className="flex gap-2">
                  <Input
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); setEmailOtpSent(false); setSupabaseToken(null); setEmailVerifiedByBackend(false); setDevOtp(null); if (touchedStep1.email) markStep1Touched("email"); }}
                    onBlur={() => markStep1Touched("email")}
                    type="email"
                    placeholder="abc@domain.com"
                    className="h-11 flex-1"
                    disabled={emailVerified}
                  />
                  {!emailVerified && (
                    <Button
                      variant="outline"
                      type="button"
                      onClick={emailOtpSent ? resendEmailOtp : sendEmailOtp}
                      className="h-11 whitespace-nowrap shrink-0"
                      disabled={sendOtpLoading || resendSeconds > 0 || !!emailError || !!passwordError}
                    >
                      {sendOtpLoading ? <Loader2 className="h-4 w-4 animate-spin" /> :
                       resendSeconds > 0 ? `${resendSeconds}s` :
                       emailOtpSent ? <><RefreshCw className="h-3.5 w-3.5 mr-1" />Resend</> :
                       <><Mail className="h-3.5 w-3.5 mr-1" />Send Code</>}
                    </Button>
                  )}
                  {emailVerified && (
                    <div className="h-11 px-3 flex items-center rounded-md bg-green-50 border border-green-200 text-green-700 text-sm font-semibold shrink-0 gap-1.5">
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" /></svg>
                      Verified
                    </div>
                  )}
                </div>
                {touchedStep1.email && emailError && <p className="text-xs text-red-600">{emailError}</p>}
              </div>

              {/* Mobile */}
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-gray-700">Mobile Number</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 font-medium border-r border-gray-200 pr-2 text-sm">+91</span>
                  <Input
                    value={phoneDigits}
                    onChange={(e) => { const d = e.target.value.replace(/\D/g, "").slice(0, 10); setMobile(d); if (touchedStep1.mobile) markStep1Touched("mobile"); }}
                    onBlur={() => markStep1Touched("mobile")}
                    inputMode="numeric" pattern="\d*" type="tel"
                    placeholder="9876543210"
                    className="pl-14 h-11"
                    maxLength={10}
                  />
                </div>
                {touchedStep1.mobile && mobileError && <p className="text-xs text-red-600">{mobileError}</p>}
              </div>

              {/* Password */}
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-gray-700">Password</label>
                <div className="relative">
                  <Input
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); setEmailOtpSent(false); setSupabaseToken(null); if (touchedStep1.password) markStep1Touched("password"); }}
                    onBlur={() => markStep1Touched("password")}
                    type={showPassword ? "text" : "password"}
                    placeholder="Create a strong password"
                    className="h-11 pr-10"
                    disabled={emailVerified}
                  />
                  <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700" onClick={() => setShowPassword(v => !v)}>
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {touchedStep1.password && passwordError && <p className="text-xs text-red-600">{passwordError}</p>}
              </div>

              {/* OTP input — shown after code is sent, hidden once verified */}
              {emailOtpSent && !emailVerified && (
                <div className="space-y-2 p-4 bg-orange-50 border border-orange-100 rounded-xl">
                  {devOtp && (
                    <div className="mb-2 p-3 bg-amber-100 border border-amber-300 rounded-lg">
                      <p className="text-xs font-bold text-amber-700 uppercase tracking-wide mb-1">Test Mode — Your OTP</p>
                      <p className="text-3xl font-black tracking-widest text-amber-900">{devOtp}</p>
                    </div>
                  )}
                  <p className="text-sm text-gray-700 font-medium">Enter the 6-digit code for <span className="font-bold">{email}</span></p>
                  <div className="flex gap-2 justify-between" onPaste={handleOtpPaste}>
                    {emailOtpDigits.map((d, i) => (
                      <input
                        key={i}
                        ref={el => { otpRefs.current[i] = el; }}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={d}
                        onChange={e => handleOtpDigit(i, e.target.value)}
                        onKeyDown={e => handleOtpKeyDown(i, e)}
                        className="w-11 h-12 text-center text-xl font-bold rounded-lg border-2 border-gray-200 focus:border-primary focus:outline-none bg-white"
                      />
                    ))}
                  </div>
                  {otpError && <p className="text-xs text-red-600">{otpError}</p>}
                  <Button
                    type="button"
                    onClick={verifyEmailOtp}
                    disabled={verifyOtpLoading || emailOtp.length !== 6}
                    className="w-full h-10 bg-primary hover:bg-primary/90 text-white"
                  >
                    {verifyOtpLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Verify Email"}
                  </Button>
                </div>
              )}
            </div>

            <label className="flex items-start gap-2 text-sm text-gray-600">
              <input type="checkbox" className="mt-1 h-4 w-4 rounded border-gray-300" checked={agreedLegal}
                onChange={(e) => { setAgreedLegal(e.target.checked); markStep1Touched("agreedLegal"); }} />
              <span>
                I agree to Diya&apos;s{" "}
                <a className="text-primary font-semibold hover:underline" href="/terms" target="_blank" rel="noreferrer">Terms of Service</a>{" "}
                and{" "}
                <a className="text-primary font-semibold hover:underline" href="/privacy" target="_blank" rel="noreferrer">Privacy Policy</a>.
              </span>
            </label>

            <Button
              onClick={() => {
                markStep1Touched("fullName", "email", "mobile", "password", "agreedLegal");
                if (!emailVerified) {
                  toast({ title: "Verify your email first", description: "Enter the code sent to your email.", variant: "destructive" });
                  return;
                }
                if (!step1Valid) {
                  toast({ title: "Check your details", description: "Please fix the highlighted fields.", variant: "destructive" });
                  return;
                }
                nextStep();
              }}
              disabled={!step1Valid}
              className="w-full h-12 text-base bg-primary hover:bg-primary/90 shadow-lg shadow-orange-200"
            >
              {isLoading ? <Loader2 className="animate-spin" /> : "Continue"}
            </Button>
          </div>
        );


      case 2: // Business type
        return (
          <div className="space-y-6 animate-in fade-in slide-in-from-right-8 duration-500">
            <div className="text-center mb-8">
              <h2 className="text-2xl font-display font-bold text-gray-900">What business do you run?</h2>
              <p className="text-gray-500 mt-1">Select the option that best describes your business.</p>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">Business type</label>
              <Select value={businessType || undefined} onValueChange={setBusinessType}>
                <SelectTrigger className="h-11 w-full">
                  <SelectValue placeholder="Select business type" />
                </SelectTrigger>
                <SelectContent>
                  {WHOLESALER_BUSINESS_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              onClick={nextStep}
              disabled={!businessType}
              className="w-full h-12 mt-6 bg-primary hover:bg-primary/90"
            >
              Continue
            </Button>
          </div>
        );

      case 3: // Business Details
        return (
          <div className="space-y-6 animate-in fade-in slide-in-from-right-8 duration-500">
            <div className="text-center mb-8">
              <h2 className="text-2xl font-display font-bold text-gray-900">Business Details</h2>
              <p className="text-gray-500 mt-1">Tell us about your distribution business.</p>
            </div>
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">Business Name</label>
                <Input
                  value={businessName}
                  onChange={(e) => {
                    setBusinessName(e.target.value);
                    if (touchedStep3.businessName) markStep3Touched("businessName");
                  }}
                  onBlur={() => markStep3Touched("businessName")}
                  placeholder="e.g. Sri Lakshmi Traders"
                  className="h-11"
                />
                {touchedStep3.businessName && businessNameError && (
                  <p className="text-xs text-red-600">{businessNameError}</p>
                )}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">GSTIN (Optional)</label>
                <Input
                  value={gstinTrim}
                  onChange={(e) => {
                    setGstin(e.target.value.toUpperCase());
                    if (touchedStep3.gstin) markStep3Touched("gstin");
                  }}
                  onBlur={() => markStep3Touched("gstin")}
                  placeholder="22AAAAA0000A1Z5"
                  className="h-11 uppercase"
                  maxLength={15}
                />
                {touchedStep3.gstin && gstinError && <p className="text-xs text-red-600">{gstinError}</p>}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">Pincode</label>
                <div className="relative">
                  <Input
                    value={pincodeDigits}
                    onChange={(e) => {
                      setPincodeDigits(e.target.value);
                      if (touchedStep3.pincode) markStep3Touched("pincode");
                    }}
                    onBlur={() => markStep3Touched("pincode")}
                    inputMode="numeric"
                    pattern="\d*"
                    placeholder="500081"
                    className="h-11 pr-10"
                    maxLength={6}
                  />
                  {pinLoading && (
                    <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-gray-400" />
                  )}
                </div>
                {touchedStep3.pincode && pincodeError && <p className="text-xs text-red-600">{pincodeError}</p>}
                {!pincodeError && pinApiError && <p className="text-xs text-red-600">{pinApiError}</p>}
                {pinLoading && pincodeDigits.length === 6 && !pinApiError && (
                  <p className="text-xs text-gray-500">Fetching location…</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">City / Town</label>
                  <Popover open={postOfficeOpen} onOpenChange={setPostOfficeOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        role="combobox"
                        aria-expanded={postOfficeOpen}
                        className={cn(
                          "w-full justify-between h-11 font-normal bg-gray-50 border-gray-200 hover:bg-gray-50",
                          !selectedPostOffice && "text-muted-foreground"
                        )}
                        disabled={
                          pinLoading ||
                          pincodeDigits.length !== 6 ||
                          !!pinApiError ||
                          postOfficeSuggestions.length === 0
                        }
                        onClick={() => markStep3Touched("cityTown")}
                      >
                        <span className="truncate text-left">
                          {selectedPostOffice || (districtHint ? `Tap to select (area: ${districtHint})` : "Enter pincode first")}
                        </span>
                        <span className="text-gray-400 shrink-0">⌄</span>
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="p-0 w-[var(--radix-popover-trigger-width)] min-w-[280px]" align="start">
                      <Command>
                        <CommandInput placeholder="Search post office…" />
                        <CommandList>
                          <CommandEmpty>No locations found.</CommandEmpty>
                          <CommandGroup>
                            {postOfficeSuggestions.map((name) => (
                              <CommandItem
                                key={name}
                                value={name}
                                onSelect={(v) => {
                                  const chosen = (v || name).trim();
                                  setSelectedPostOffice(chosen);
                                  setPostOfficeOpen(false);
                                  markStep3Touched("cityTown");
                                }}
                              >
                                {name}
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                  {touchedStep3.cityTown && cityTownError && (
                    <p className="text-xs text-red-600">{cityTownError}</p>
                  )}
                  {districtHint && !pinApiError && pincodeDigits.length === 6 && (
                    <p className="text-xs text-gray-500">
                      District: {districtHint}. Select the post office that matches your location.
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">State</label>
                  <Input
                    value={inferredState}
                    readOnly
                    tabIndex={-1}
                    placeholder="Autofilled from pincode"
                    className="h-11 bg-gray-50 text-gray-900 cursor-default"
                    onBlur={() => markStep3Touched("state")}
                  />
                  {touchedStep3.state && stateError && <p className="text-xs text-red-600">{stateError}</p>}
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">Full Address</label>
                <Input value={fullAddress} onChange={(e) => setFullAddress(e.target.value)} placeholder="Shop No, Street, Area" className="h-11" />
              </div>
            </div>
            <Button
              onClick={() => {
                markStep3Touched("businessName", "gstin", "pincode", "cityTown", "state");
                if (step3Valid) submitRegistration();
              }}
              disabled={!step3Valid}
              className="w-full h-12 bg-primary hover:bg-primary/90"
            >
              Create Account
            </Button>
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-between">
          {step > 1 && step < 4 ? (
            <Button variant="ghost" size="sm" onClick={prevStep} className="text-gray-500 hover:text-gray-900 -ml-2">
              <ArrowLeft className="h-4 w-4 mr-1" /> Back
            </Button>
          ) : <div />}

          {step < 4 && (
            <div className="text-sm font-medium text-gray-400">
              Step {step} of 3
            </div>
          )}
        </div>

        <Card className="border-gray-200 shadow-xl shadow-gray-200/50 overflow-hidden">
          {step < 4 && (
            <div className="h-1 bg-gray-100 w-full">
              <div
                className="h-full bg-primary transition-all duration-500 ease-out"
                style={{ width: `${(step / 3) * 100}%` }}
              />
            </div>
          )}
          <CardContent className="p-6 sm:p-8">
            {renderStep()}
          </CardContent>
        </Card>

        {step === 1 && (
          <div className="mt-6 text-center">
            <p className="text-sm text-gray-500">
              Already have an account?{" "}
              <Link href="/login" className="font-semibold text-primary hover:underline">Sign In</Link>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
