import { useMemo, useRef, useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import {
  getWholesalerSettings,
  updateWholesalerSettings,
  changeWholesalerPassword,
} from "@/services/wholesalerSettings";
import {
  User,
  Building,
  Bell,
  Lock,
  Save,
  Upload,
  Link2,
  Loader2,
  CheckCircle2,
  XCircle,
  Eye,
  EyeOff,
  Download,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { WHOLESALER_BUSINESS_TYPES } from "@/lib/businessTypes";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import avatarImage from "@assets/generated_images/professional_business_avatar_for_a_wholesaler.png";
import { createTallyJob, pollJob, getTallySettings, saveTallySettings, downloadBridgeSetup, type TallySettingsDTO } from "@/services/tally";
import { useLocation } from "wouter";
import { useAuth } from "@/context/AuthContext";
import { mergeAuthProfile } from "@/lib/accountProfile";
import api from "@/lib/api";
import { uploadImageUnsignedToCloudinary, validateImageFile } from "@/lib/cloudinary";
import { getGstinValidationError, normalizeGstin } from "@/lib/gstin";

export default function SettingsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const { user, setUser } = useAuth();
  const { data, isLoading } = useQuery({
    queryKey: ["wholesaler-settings"],
    queryFn: getWholesalerSettings,
  });

  const [ownerName, setOwnerName] = useState("");
  const [phone, setPhone] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [email, setEmail] = useState("");
  const [gstin, setGstin] = useState("");
  const [gstinTouched, setGstinTouched] = useState(false);
  const [address, setAddress] = useState("");
  const [state, setState] = useState("");
  const [businessType, setBusinessType] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  useEffect(() => {
    if (!data) return;
    setOwnerName(data.ownerName ?? "");
    setPhone(data.phone ?? "");
    setBusinessName(data.businessName ?? "");
    setEmail(data.email ?? "");
    setGstin(data.gstin ?? "");
    setAddress(data.address ?? "");
    setState(data.state ?? "");
    setBusinessType(data.businessType ?? "");

    setUser((prev) =>
      mergeAuthProfile(prev as Record<string, unknown> | null, {
        email: data.email,
        phone: data.phone,
        name: data.ownerName,
      }) as typeof prev,
    );
  }, [data, setUser]);

  const gstinNormalized = normalizeGstin(gstin);
  const gstinError = getGstinValidationError(gstin);

  const saveMutation = useMutation({
    mutationFn: updateWholesalerSettings,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["wholesaler-settings"] });
      setUser((prev) =>
        mergeAuthProfile(prev as Record<string, unknown> | null, {
          email: email.trim() || undefined,
          phone: phone.trim() || undefined,
          name: ownerName.trim() || undefined,
        }) as typeof prev,
      );
      toast({ title: "Settings saved" });
    },
    onError: (err: any) => {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Could not save settings. Please try again.";
      toast({ title: "Save failed", description: msg, variant: "destructive" });
    },
  });

  const handleSave = () => {
    const trimmedEmail = email.trim();
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      toast({
        title: "Invalid email",
        description: "Please enter a valid email (e.g., abc@domain.com).",
        variant: "destructive",
      });
      return;
    }
    if (gstinError) {
      setGstinTouched(true);
      return;
    }
    const payload: Parameters<typeof updateWholesalerSettings>[0] = {
      businessName: businessName || null,
      ownerName: ownerName || null,
      phone: phone || null,
      address: address || null,
      state: state || null,
      gstin: gstinNormalized || null,
    };
    // Only send email when user explicitly set it (avoid wiping).
    if (trimmedEmail) payload.email = trimmedEmail;
    const trimmedType = businessType.trim();
    if (trimmedType) {
      payload.businessType = trimmedType;
    }
    saveMutation.mutate(payload);
  };

  const handleChangePassword = async () => {
    if (!currentPassword) {
      toast({
        title: "Current password required",
        description: "Enter your current password.",
        variant: "destructive",
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({
        title: "Passwords do not match",
        description: "New password and confirmation must be the same.",
        variant: "destructive",
      });
      return;
    }
    if (newPassword.length < 6) {
      toast({
        title: "Password too short",
        description: "New password must be at least 6 characters.",
        variant: "destructive",
      });
      return;
    }
    setPasswordSaving(true);
    try {
      await changeWholesalerPassword({
        currentPassword,
        newPassword,
      });
      toast({ title: "Password updated", description: "You can use your new password on next login." });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      const data = err?.response?.data;
      const msg =
        (typeof data?.message === "string" && data.message) ||
        (typeof data === "string" ? data : null) ||
        "Could not update password. Check your current password.";
      toast({ title: "Update failed", description: msg, variant: "destructive" });
    } finally {
      setPasswordSaving(false);
    }
  };

  const disabled = isLoading;

  const [tallyChecking, setTallyChecking] = useState(false);
  const [tallyResult, setTallyResult] = useState<{ connected: boolean; companyName?: string } | null>(null);

  const [tallySettings, setTallySettings] = useState<TallySettingsDTO>({
    salesLedgerName: "Sales",
    cashLedgerName: "Cash",
    upiLedgerName: "UPI",
    neftLedgerName: null,
    sundryDebtorsGroup: "Sundry Debtors",
    tallyUrl: "",
  });
  const [tallySettingsLoading, setTallySettingsLoading] = useState(false);
  const [tallySettingsSaving, setTallySettingsSaving] = useState(false);
  const [bridgeConfigDownloading, setBridgeConfigDownloading] = useState(false);

  useEffect(() => {
    setTallySettingsLoading(true);
    getTallySettings()
      .then(setTallySettings)
      .catch(() => {/* keep defaults */})
      .finally(() => setTallySettingsLoading(false));
  }, []);

  const handleDownloadBridgeSetup = async () => {
    setBridgeConfigDownloading(true);
    try {
      await downloadBridgeSetup();
    } catch {
      toast({ title: "Download failed", description: "Could not generate bridge setup.", variant: "destructive" });
    } finally {
      setBridgeConfigDownloading(false);
    }
  };

  const handleSaveTallySettings = async () => {
    setTallySettingsSaving(true);
    try {
      const saved = await saveTallySettings(tallySettings);
      setTallySettings(saved);
      toast({ title: "Tally settings saved" });
    } catch {
      toast({ title: "Save failed", description: "Could not save Tally settings.", variant: "destructive" });
    } finally {
      setTallySettingsSaving(false);
    }
  };

  const currentAvatarUrl = (user as any)?.avatarUrl as string | undefined;
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarProgress, setAvatarProgress] = useState<number>(0);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const avatarDisplayUrl = avatarPreviewUrl || currentAvatarUrl || avatarImage;

  const avatarInitials = useMemo(() => {
    const base = ownerName || data?.ownerName || data?.businessName || "Account";
    const parts = String(base).trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "A";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }, [ownerName, data?.ownerName, data?.businessName]);

  useEffect(() => {
    return () => {
      if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
    };
  }, [avatarPreviewUrl]);

  const handleSelectAvatar = (file: File | null) => {
    setAvatarError(null);
    if (!file) {
      setAvatarFile(null);
      if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
      setAvatarPreviewUrl(null);
      return;
    }

    const err = validateImageFile(file);
    if (err) {
      setAvatarError(err);
      setAvatarFile(null);
      if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
      setAvatarPreviewUrl(null);
      return;
    }

    setAvatarFile(file);
    if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
    setAvatarPreviewUrl(URL.createObjectURL(file));
  };

  const uploadAvatarToCloudinary = async () => {
    if (!avatarFile) return;
    setAvatarError(null);
    setAvatarUploading(true);
    setAvatarProgress(0);

    try {
      const { secureUrl } = await uploadImageUnsignedToCloudinary({
        file: avatarFile,
        onProgress: (p) => setAvatarProgress(p),
      });

      await api.put("/users/me/avatar", { avatarUrl: secureUrl });
      setUser(user ? ({ ...(user as any), avatarUrl: secureUrl } as any) : user);
      toast({ title: "Profile photo updated" });
      setAvatarFile(null);
      if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
      setAvatarPreviewUrl(null);
      setAvatarProgress(0);
    } catch (e: any) {
      setAvatarError(e?.message || "Upload failed. Please try again.");
      toast({ title: "Upload failed", description: e?.message || "Please try again.", variant: "destructive" });
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleCheckTally = async () => {
    setTallyChecking(true);
    setTallyResult(null);
    try {
      const job = await createTallyJob("TALLY_PING");
      const completed = await pollJob(job.id, 30000);
      if (completed.status === "COMPLETED") {
        const data = completed.resultData as { connected: boolean; companyName?: string };
        setTallyResult(data);
      } else if (completed.status === "EXPIRED") {
        setTallyResult({ connected: false });
        toast({
          title: "Bridge not responding",
          description: "Make sure DIYATallyBridge.exe is running on this computer.",
          variant: "destructive",
        });
      } else {
        setTallyResult({ connected: false });
      }
    } catch {
      setTallyResult({ connected: false });
    } finally {
      setTallyChecking(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-gray-900">Settings</h1>
        <p className="text-sm text-gray-500">Manage your account, business profile, and preferences.</p>
      </div>

      <Tabs defaultValue="profile" className="w-full">
        <div className="flex flex-col md:flex-row gap-6">
          {/* Sidebar Navigation for Settings */}
          <div className="w-full md:w-64 shrink-0">
            <TabsList className="flex flex-col h-auto w-full bg-transparent p-0 space-y-1">
              <TabsTrigger 
                value="profile" 
                className="w-full justify-start px-4 py-3 h-auto rounded-lg border border-transparent data-[state=active]:bg-white data-[state=active]:border-gray-200 data-[state=active]:shadow-sm"
              >
                <User className="h-4 w-4 mr-3" /> Profile
              </TabsTrigger>
              <TabsTrigger 
                value="business" 
                className="w-full justify-start px-4 py-3 h-auto rounded-lg border border-transparent data-[state=active]:bg-white data-[state=active]:border-gray-200 data-[state=active]:shadow-sm"
              >
                <Building className="h-4 w-4 mr-3" /> Business Info
              </TabsTrigger>
              <TabsTrigger 
                value="notifications" 
                className="w-full justify-start px-4 py-3 h-auto rounded-lg border border-transparent data-[state=active]:bg-white data-[state=active]:border-gray-200 data-[state=active]:shadow-sm"
              >
                <Bell className="h-4 w-4 mr-3" /> Notifications
              </TabsTrigger>
              <TabsTrigger 
                value="security" 
                className="w-full justify-start px-4 py-3 h-auto rounded-lg border border-transparent data-[state=active]:bg-white data-[state=active]:border-gray-200 data-[state=active]:shadow-sm"
              >
                <Lock className="h-4 w-4 mr-3" /> Security
              </TabsTrigger>
              <TabsTrigger 
                value="tally" 
                className="w-full justify-start px-4 py-3 h-auto rounded-lg border border-transparent data-[state=active]:bg-white data-[state=active]:border-gray-200 data-[state=active]:shadow-sm"
              >
                <Link2 className="h-4 w-4 mr-3" /> Tally Integration
              </TabsTrigger>
            </TabsList>
          </div>

          {/* Content Area */}
          <div className="flex-1 space-y-6">
            
            {/* PROFILE SETTINGS */}
            <TabsContent value="profile" className="mt-0 space-y-6">
              <Card className="bg-white border-gray-200 shadow-sm">
                <CardHeader>
                  <CardTitle>Personal Information</CardTitle>
                  <CardDescription>Update your photo and personal details.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="flex items-center gap-6">
                    <Avatar className="h-24 w-24 border-4 border-gray-50">
                      <AvatarImage src={avatarDisplayUrl} />
                      <AvatarFallback>{avatarInitials}</AvatarFallback>
                    </Avatar>
                    <div className="space-y-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => handleSelectAvatar(e.target.files?.[0] ?? null)}
                      />
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          className="gap-2"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={avatarUploading}
                        >
                          <Upload className="h-4 w-4" /> {avatarFile ? "Change photo" : "Select photo"}
                        </Button>
                        <Button
                          type="button"
                          className="bg-primary hover:bg-primary/90 text-white gap-2"
                          onClick={uploadAvatarToCloudinary}
                          disabled={!avatarFile || avatarUploading}
                        >
                          {avatarUploading ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" /> Uploading{avatarProgress ? ` (${avatarProgress}%)` : "…"}
                            </>
                          ) : (
                            "Upload"
                          )}
                        </Button>
                      </div>
                      {avatarPreviewUrl && (
                        <p className="text-xs text-gray-500">
                          Previewing selected image. Click <span className="font-medium">Upload</span> to save.
                        </p>
                      )}
                      {avatarError && <p className="text-xs text-red-600">{avatarError}</p>}
                    </div>
                  </div>

                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Full Name</Label>
                      <Input
                        value={ownerName}
                        onChange={(e) => setOwnerName(e.target.value)}
                        disabled={disabled}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Email Address</Label>
                      <Input
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        disabled={disabled}
                        placeholder="abc@domain.com"
                      />
                      {email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && (
                        <p className="text-xs text-red-600">Please enter a valid email address.</p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label>Phone Number</Label>
                      <Input
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        disabled={disabled}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Role</Label>
                      <Input defaultValue="Owner" disabled className="bg-gray-50" />
                    </div>
                  </div>
                  
                  <div className="flex justify-end">
                    <Button
                      className="bg-primary hover:bg-primary/90 text-white gap-2"
                      onClick={handleSave}
                      disabled={disabled || saveMutation.isPending}
                    >
                      <Save className="h-4 w-4" /> Save Changes
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* BUSINESS SETTINGS */}
            <TabsContent value="business" className="mt-0 space-y-6">
              <Card className="bg-white border-gray-200 shadow-sm">
                <CardHeader>
                  <CardTitle>Business Details</CardTitle>
                  <CardDescription>Manage your wholesale business information.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="space-y-2">
                    <Label>Business Name</Label>
                    <Input
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      disabled={disabled}
                    />
                  </div>
                  
                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>GSTIN</Label>
                      <Input
                        value={gstinNormalized}
                        onChange={(e) => setGstin(e.target.value.toUpperCase())}
                        onBlur={() => setGstinTouched(true)}
                        disabled={disabled}
                        placeholder="22AAAAA0000A1Z5"
                        className="uppercase"
                        maxLength={15}
                      />
                      {gstinTouched && gstinError && (
                        <p className="text-xs text-red-600">{gstinError}</p>
                      )}
                    </div>
                    <div className="space-y-2 md:col-span-2">
                      <Label>Business type</Label>
                      <Select
                        value={businessType || undefined}
                        onValueChange={setBusinessType}
                        disabled={disabled}
                      >
                        <SelectTrigger className="w-full">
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
                      <p className="text-xs text-gray-500">
                        Shown for your records. Legacy accounts can set this once here.
                      </p>
                    </div>
                  </div>

                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="space-y-2 md:col-span-2">
                      <Label>Address</Label>
                      <Input
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        disabled={disabled}
                        placeholder="Shop / Building, Street"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>State</Label>
                      <Input
                        value={state}
                        onChange={(e) => setState(e.target.value)}
                        disabled={disabled}
                        placeholder="e.g. Andhra Pradesh"
                      />
                      <p className="text-xs text-gray-500">
                        Required for CGST + SGST vs IGST calculation on Tally invoices.
                      </p>
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <Button
                      className="bg-primary hover:bg-primary/90 text-white gap-2"
                      onClick={handleSave}
                      disabled={disabled || saveMutation.isPending}
                    >
                      <Save className="h-4 w-4" /> Save Changes
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* NOTIFICATIONS */}
            <TabsContent value="notifications" className="mt-0 space-y-6">
              <Card className="bg-white border-gray-200 shadow-sm">
                <CardHeader>
                  <CardTitle>Notification Preferences</CardTitle>
                  <CardDescription>Choose how you want to be notified.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label className="text-base">New Orders</Label>
                      <p className="text-sm text-gray-500">Receive alerts when retailers place orders.</p>
                    </div>
                    <Switch defaultChecked />
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label className="text-base">Payment Received</Label>
                      <p className="text-sm text-gray-500">Get notified when payments are made via UPI.</p>
                    </div>
                    <Switch defaultChecked />
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label className="text-base">Low Stock Alerts</Label>
                      <p className="text-sm text-gray-500">Notify when product stock goes below threshold.</p>
                    </div>
                    <Switch defaultChecked />
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label className="text-base">Daily Reports</Label>
                      <p className="text-sm text-gray-500">Receive a daily summary email at 8 PM.</p>
                    </div>
                    <Switch />
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* SECURITY */}
            <TabsContent value="security" className="mt-0 space-y-6">
              <Card className="bg-white border-gray-200 shadow-sm">
                <CardHeader>
                  <CardTitle>Security Settings</CardTitle>
                  <CardDescription>Protect your account and data.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="currentPassword">Current Password</Label>
                    <div className="relative">
                      <Input
                        id="currentPassword"
                        type={showCurrentPassword ? "text" : "password"}
                        autoComplete="current-password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        disabled={disabled || passwordSaving}
                        className="pr-10"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute right-0.5 top-1/2 h-8 w-8 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        onClick={() => setShowCurrentPassword((v) => !v)}
                        disabled={disabled || passwordSaving}
                        aria-label={showCurrentPassword ? "Hide current password" : "Show current password"}
                      >
                        {showCurrentPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>
                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="newPassword">New Password</Label>
                      <div className="relative">
                        <Input
                          id="newPassword"
                          type={showNewPassword ? "text" : "password"}
                          autoComplete="new-password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          disabled={disabled || passwordSaving}
                          className="pr-10"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="absolute right-0.5 top-1/2 h-8 w-8 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                          onClick={() => setShowNewPassword((v) => !v)}
                          disabled={disabled || passwordSaving}
                          aria-label={showNewPassword ? "Hide new password" : "Show new password"}
                        >
                          {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </Button>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="confirmPassword">Confirm New Password</Label>
                      <div className="relative">
                        <Input
                          id="confirmPassword"
                          type={showConfirmPassword ? "text" : "password"}
                          autoComplete="new-password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          disabled={disabled || passwordSaving}
                          className="pr-10"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="absolute right-0.5 top-1/2 h-8 w-8 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                          onClick={() => setShowConfirmPassword((v) => !v)}
                          disabled={disabled || passwordSaving}
                          aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                        >
                          {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </Button>
                      </div>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      className="bg-primary hover:bg-primary/90 text-white gap-2"
                      onClick={handleChangePassword}
                      disabled={disabled || passwordSaving}
                    >
                      {passwordSaving ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" /> Updating…
                        </>
                      ) : (
                        "Update Password"
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* TALLY INTEGRATION */}
            <TabsContent value="tally" className="mt-0 space-y-6">

              {/* Connection Test */}
              <Card className="bg-white border-gray-200 shadow-sm">
                <CardHeader>
                  <CardTitle>Connection Test</CardTitle>
                  <CardDescription>Verify Tally is running on this computer before syncing.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleCheckTally}
                    disabled={tallyChecking}
                    className="gap-2"
                  >
                    {tallyChecking ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" /> Checking…
                      </>
                    ) : (
                      "Check Tally Connection"
                    )}
                  </Button>
                  {tallyResult !== null && (
                    <div
                      className={`rounded-lg border p-4 flex items-start gap-3 ${
                        tallyResult.connected
                          ? "bg-green-50 border-green-200 text-green-800"
                          : "bg-red-50 border-red-200 text-red-800"
                      }`}
                    >
                      {tallyResult.connected ? (
                        <>
                          <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
                          <div>
                            <p className="text-sm font-medium">Connected to Tally</p>
                            {tallyResult.companyName && (
                              <p className="text-sm mt-0.5">Company: <span className="font-semibold">{tallyResult.companyName}</span></p>
                            )}
                          </div>
                        </>
                      ) : (
                        <>
                          <XCircle className="h-5 w-5 shrink-0 mt-0.5" />
                          <div>
                            <p className="text-sm font-medium">Tally not detected</p>
                            <p className="text-sm mt-0.5 text-red-700">Open Tally on this computer and enable the HTTP Server (port 9000), then try again.</p>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Bridge Setup */}
              <Card className="bg-white border-gray-200 shadow-sm">
                <CardHeader>
                  <CardTitle>Tally Bridge Setup</CardTitle>
                  <CardDescription>
                    Install the bridge once — after that, Tally sync works automatically every time you use DIYA.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  {/* Steps */}
                  <div className="space-y-3">
                    {[
                      {
                        step: "1",
                        title: "Download Bridge Setup",
                        desc: "Click the button below — downloads a zip with everything you need.",
                      },
                      {
                        step: "2",
                        title: "Extract the zip anywhere",
                        desc: "Desktop or any folder works. You'll see DIYATallyBridge.exe inside.",
                      },
                      {
                        step: "3",
                        title: "Double-click DIYATallyBridge.exe",
                        desc: "A green dot appears in your taskbar (bottom-right corner). That's it — you're connected.",
                      },
                      {
                        step: "4",
                        title: "Done — works automatically",
                        desc: "The bridge starts itself every time you turn on your computer. No terminal, no config.",
                      },
                    ].map(({ step, title, desc }) => (
                      <div key={step} className="flex gap-3">
                        <div className="flex-shrink-0 h-7 w-7 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center">
                          {step}
                        </div>
                        <div>
                          <p className="text-sm font-medium text-gray-800">{title}</p>
                          <p className="text-xs text-gray-500 mt-0.5">{desc}</p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <Button
                    type="button"
                    className="bg-primary hover:bg-primary/90 text-white gap-2"
                    onClick={handleDownloadBridgeSetup}
                    disabled={bridgeConfigDownloading}
                  >
                    {bridgeConfigDownloading
                      ? <><Loader2 className="h-4 w-4 animate-spin" /> Preparing…</>
                      : <><Download className="h-4 w-4" /> Download Bridge Setup (.zip)</>
                    }
                  </Button>

                  <p className="text-xs text-gray-400">
                    Windows only · Requires Tally to be open with HTTP Server enabled on port 9000
                  </p>
                </CardContent>
              </Card>

              {/* Import Products */}
              <Card className="bg-white border-gray-200 shadow-sm">
                <CardHeader>
                  <CardTitle>Import Products from Tally</CardTitle>
                  <CardDescription>
                    Import your entire product catalog from Tally in one click. Stock groups become
                    categories automatically. Products already in DIYA are skipped.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button
                    type="button"
                    className="bg-primary hover:bg-primary/90 text-white gap-2"
                    onClick={() => setLocation("/tally-import")}
                  >
                    Import Products →
                  </Button>
                </CardContent>
              </Card>

              {/* Ledger Configuration */}
              <Card className="bg-white border-gray-200 shadow-sm">
                <CardHeader>
                  <CardTitle>Ledger Names</CardTitle>
                  <CardDescription>
                    Match DIYA's payment modes and accounts to the exact ledger names in your Tally company.
                    These must match exactly what appears in Tally — spelling and capitalization included.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  {tallySettingsLoading ? (
                    <div className="flex items-center gap-2 text-gray-500 text-sm">
                      <Loader2 className="h-4 w-4 animate-spin" /> Loading…
                    </div>
                  ) : (
                    <>
                      {/* Tally Server URL */}
                      <div className="space-y-2 pb-4 border-b border-gray-100">
                        <Label>Tally Server URL</Label>
                        <Input
                          value={tallySettings.tallyUrl ?? ""}
                          onChange={(e) => setTallySettings(s => ({ ...s, tallyUrl: e.target.value }))}
                          placeholder="http://localhost:9000"
                        />
                        <p className="text-xs text-gray-500">
                          Leave blank to use <code className="bg-gray-100 px-1 rounded">localhost:9000</code> (works only in development).
                          In production, run <code className="bg-gray-100 px-1 rounded">ngrok http 9000</code> on your Tally PC
                          and paste the HTTPS URL here (e.g. <code className="bg-gray-100 px-1 rounded">https://abc123.ngrok.io</code>).
                        </p>
                      </div>

                      <div className="grid md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>Sales Ledger</Label>
                          <Input
                            value={tallySettings.salesLedgerName}
                            onChange={(e) => setTallySettings(s => ({ ...s, salesLedgerName: e.target.value }))}
                            placeholder="Sales"
                          />
                          <p className="text-xs text-gray-500">Used on every sales voucher sent to Tally.</p>
                        </div>
                        <div className="space-y-2">
                          <Label>Sundry Debtors Group</Label>
                          <Input
                            value={tallySettings.sundryDebtorsGroup}
                            onChange={(e) => setTallySettings(s => ({ ...s, sundryDebtorsGroup: e.target.value }))}
                            placeholder="Sundry Debtors"
                          />
                          <p className="text-xs text-gray-500">Parent group for all retailer party ledgers.</p>
                        </div>
                        <div className="space-y-2">
                          <Label>Cash Ledger</Label>
                          <Input
                            value={tallySettings.cashLedgerName}
                            onChange={(e) => setTallySettings(s => ({ ...s, cashLedgerName: e.target.value }))}
                            placeholder="Cash"
                          />
                          <p className="text-xs text-gray-500">Used for cash payment receipts.</p>
                        </div>
                        <div className="space-y-2">
                          <Label>UPI Ledger</Label>
                          <Input
                            value={tallySettings.upiLedgerName}
                            onChange={(e) => setTallySettings(s => ({ ...s, upiLedgerName: e.target.value }))}
                            placeholder="UPI"
                          />
                          <p className="text-xs text-gray-500">Used for UPI payment receipts.</p>
                        </div>
                        <div className="space-y-2">
                          <Label>NEFT / RTGS Ledger <span className="text-gray-400 font-normal">(optional)</span></Label>
                          <Input
                            value={tallySettings.neftLedgerName ?? ""}
                            onChange={(e) => setTallySettings(s => ({ ...s, neftLedgerName: e.target.value || null }))}
                            placeholder="NEFT/RTGS (leave blank if unused)"
                          />
                        </div>
                      </div>
                      <div className="flex justify-end">
                        <Button
                          type="button"
                          className="bg-primary hover:bg-primary/90 text-white gap-2"
                          onClick={handleSaveTallySettings}
                          disabled={tallySettingsSaving}
                        >
                          {tallySettingsSaving ? (
                            <><Loader2 className="h-4 w-4 animate-spin" /> Saving…</>
                          ) : (
                            <><Save className="h-4 w-4" /> Save Tally Settings</>
                          )}
                        </Button>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>

            </TabsContent>

          </div>
        </div>
      </Tabs>
    </div>
  );
}
