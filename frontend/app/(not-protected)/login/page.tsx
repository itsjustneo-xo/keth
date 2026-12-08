"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff, ArrowLeft, Mail, KeyRound } from "lucide-react";
import LoadingOverlay from "@/components/LoadingOverlay";
import { callBackend } from "@/lib/helpers";
import AlertDiv from "@/components/AlertDiv";
import { useTheme } from "next-themes";
import { useRole } from "@/lib/RoleContext";
import Toast from "@/components/Toast";
import { formatAppPath } from "@/lib/paths";

export default function Login() {
  const { setTheme } = useTheme();
  const { refreshCurrentUser } = useRole();
  const ENABLE_FORGOT_PASSWORD =
    process.env.NEXT_PUBLIC_ENABLE_FORGOT_PASSWORD === "true";

  useEffect(() => {
    setTheme("light");
  }, [setTheme]);

  useEffect(() => {
    const savedEmail = localStorage.getItem("keth_saved_email");
    if (savedEmail) {
      setEmail(savedEmail);
      setRememberMe(true);
    }
  }, []);

  // View state: 'login' | 'forgot-email' | 'forgot-reset' | 'mfa-verify'
  const [viewMode, setViewMode] = useState<
    "login" | "forgot-email" | "forgot-reset" | "mfa-verify"
  >("login");

  // Sign in state
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);

  // Forgot password & MFA state
  const [resetEmail, setResetEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [devOtp, setDevOtp] = useState<string | null>(null);

  // Status & feedback state
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{
    type: "success" | "error" | "warning" | "info";
    message: string;
  } | null>(null);

  function clearMessages() {
    if (errorMsg) setErrorMsg("");
    if (successMsg) setSuccessMsg("");
  }

  // --- STEP 1: INITIAL LOGIN (CHECKS PASSWORD & SENDS OTP) ---
  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    clearMessages();

    try {
      if (!email.trim()) {
        setErrorMsg("Please enter your email");
        return;
      }
      if (!password.trim()) {
        setErrorMsg("Please enter your password");
        return;
      }

      setLoading(true);
      const { data } = await callBackend(
        "auth/login/",
        "POST",
        {
          email: email.trim().toLowerCase(),
          password,
        },
        false,
      );

      // Safely extract payload whether callBackend wraps it in .data or not
      const payload = (data as any)?.data || data;

      // Catch MFA Bypass
      if (payload?.mfa_bypassed) {
        const authKeys = [
          "access_token",
          "refresh_token",
          "id",
          "first_name",
          "last_name",
          "email",
        ];
        authKeys.forEach((key) => {
          localStorage.removeItem(key);
          sessionStorage.removeItem(key);
        });

        if (rememberMe) {
          localStorage.setItem("keth_saved_email", email.trim().toLowerCase());
        } else {
          localStorage.removeItem("keth_saved_email");
        }

        const storage = rememberMe ? localStorage : sessionStorage;
        storage.setItem("access_token", payload.access);
        storage.setItem("refresh_token", payload.refresh);
        document.cookie = `auth_token=${encodeURIComponent(
          payload.access,
        )}; path=/; samesite=lax; max-age=${60 * 60 * 24 * 7}`;

        if (payload.user) {
          storage.setItem("id", String(payload.user.id));
          storage.setItem("first_name", payload.user.first_name || "");
          storage.setItem("last_name", payload.user.last_name || "");
          storage.setItem("email", payload.user.email || email);
        }

        await refreshCurrentUser();
        const savedPath = sessionStorage.getItem("redirect-after-login");
        sessionStorage.removeItem("redirect-after-login");

        setToast({
          type: "success",
          message: "Login successful. Redirecting...",
        });
        setTimeout(() => {
          window.location.assign(formatAppPath(savedPath));
        }, 1200);
        return;
      }

      if (
        payload?.status === "otp_required" ||
        (data as any)?.status === "otp_required"
      ) {
        setSuccessMsg(
          payload?.message ||
            (data as any)?.message ||
            "Verification code sent to your email.",
        );
        setOtpCode("");
        setViewMode("mfa-verify");
        return;
      }

      if (payload?.status === false || (data as any)?.status === false) {
        setErrorMsg(
          payload?.message || payload?.error || "Invalid email or password",
        );
        return;
      }
    } catch (err) {
      console.error("LOGIN ERROR:", err);
      setErrorMsg("Invalid credentials. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  // --- STEP 2: VERIFY MFA CODE & SET SESSION TOKENS ---
  async function handleVerifyMfa(e: React.FormEvent) {
    e.preventDefault();
    clearMessages();

    if (!otpCode.trim() || otpCode.length < 6) {
      setErrorMsg("Please enter the 6-digit verification code");
      return;
    }

    try {
      setLoading(true);
      const { data } = await callBackend(
        "auth/verify-login/",
        "POST",
        {
          email: email.trim().toLowerCase(),
          otp: otpCode.trim(),
        },
        false,
      );

      // Safely extract payload
      const payload = (data as any)?.data || data;

      if (payload?.status === false || (data as any)?.status === false) {
        setErrorMsg(payload?.message || "Invalid or expired verification code");
        return;
      }

      // Ensure we have access tokens before proceeding
      if (!payload?.access) {
        setErrorMsg(
          "Failed to retrieve security tokens. Please try logging in again.",
        );
        return;
      }

      const authKeys = [
        "access_token",
        "refresh_token",
        "id",
        "first_name",
        "last_name",
        "email",
      ];
      authKeys.forEach((key) => {
        localStorage.removeItem(key);
        sessionStorage.removeItem(key);
      });

      if (rememberMe) {
        localStorage.setItem("keth_saved_email", email.trim().toLowerCase());
      } else {
        localStorage.removeItem("keth_saved_email");
      }

      const storage = rememberMe ? localStorage : sessionStorage;
      storage.setItem("access_token", payload.access);
      storage.setItem("refresh_token", payload.refresh);
      document.cookie = `auth_token=${payload.access}; path=/; samesite=lax; max-age=${60 * 60 * 24 * 7}`;

      if (payload.user) {
        storage.setItem("id", String(payload.user.id));
        storage.setItem("first_name", payload.user.first_name || "");
        storage.setItem("last_name", payload.user.last_name || "");
        storage.setItem("email", payload.user.email || email);
      }

      await refreshCurrentUser();

      const savedPath = sessionStorage.getItem("redirect-after-login");
      sessionStorage.removeItem("redirect-after-login");

      setToast({
        type: "success",
        message: "Login successful. Redirecting...",
      });

      setTimeout(() => {
        window.location.assign(formatAppPath(savedPath));
      }, 1200);
    } catch (err) {
      console.error("MFA VERIFY ERROR:", err);
      setErrorMsg("Invalid or expired verification code.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSendResetCode(e: React.FormEvent) {
    e.preventDefault();
    clearMessages();
    setDevOtp(null);

    if (!resetEmail.trim()) {
      setErrorMsg("Please enter your email address");
      return;
    }

    try {
      setLoading(true);
      const { data } = await callBackend(
        "auth/forgot-password/",
        "POST",
        { email: resetEmail.trim().toLowerCase() },
        false,
      );

      if (!data.status) {
        setErrorMsg(data.message || "No account found with this email address");
        return;
      }

      setSuccessMsg(data.message || "Verification code sent to your email.");
      const resData = data as Record<string, any>;
      if (resData.otp) {
        setDevOtp(String(resData.otp));
      }
      setViewMode("forgot-reset");
    } catch (err) {
      console.error("FORGOT PASSWORD ERROR:", err);
      setErrorMsg("Failed to send verification code. Please check your email.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    clearMessages();

    if (!otpCode.trim()) {
      setErrorMsg("Please enter the verification code");
      return;
    }
    if (!newPassword.trim()) {
      setErrorMsg("Please enter a new password");
      return;
    }
    if (newPassword.length < 6) {
      setErrorMsg("Password must be at least 6 characters long");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg("Passwords do not match");
      return;
    }

    try {
      setLoading(true);
      const { data } = await callBackend(
        "auth/reset-password/",
        "POST",
        {
          email: resetEmail.trim().toLowerCase(),
          otp: otpCode.trim(),
          new_password: newPassword,
        },
        false,
      );

      if (!data.status) {
        setErrorMsg(data.message || "Failed to reset password");
        return;
      }

      setToast({
        type: "success",
        message:
          "Password reset successfully! Please sign in with your new password.",
      });

      setEmail(resetEmail.trim().toLowerCase());
      setPassword("");
      setResetEmail("");
      setOtpCode("");
      setNewPassword("");
      setConfirmPassword("");
      setDevOtp(null);
      setViewMode("login");
    } catch (err) {
      console.error("RESET PASSWORD ERROR:", err);
      setErrorMsg("Invalid or expired verification code");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {loading && (
        <div className="fixed inset-0 z-50 w-full h-full overflow-hidden">
          <LoadingOverlay />
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          1. SIGN IN VIEW
      ───────────────────────────────────────────────────────────── */}
      {viewMode === "login" && (
        <div className="space-y-6">
          <div className="space-y-1.5">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Sign in to your account
            </h2>
            <p className="text-sm sm:text-base text-slate-500 font-medium">
              Enter your email and password to continue
            </p>
          </div>

          {errorMsg && <AlertDiv type="error" message={errorMsg} />}
          {successMsg && <AlertDiv type="success" message={successMsg} />}

          <form onSubmit={handleLogin} className="space-y-5">
            <div className="space-y-2">
              <label
                htmlFor="email"
                className="block text-sm sm:text-base font-bold text-slate-800"
              >
                Email
              </label>
              <div className="relative">
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  placeholder="Enter your email"
                  onChange={(e) => {
                    setEmail(e.target.value);
                    clearMessages();
                  }}
                  className="w-full h-12 sm:h-13 px-4 pr-12 rounded-xl border border-slate-200 bg-white text-sm sm:text-base text-slate-900 font-medium placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                  <Mail className="w-5 h-5" />
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="password"
                className="block text-sm sm:text-base font-bold text-slate-800"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  placeholder="Enter your password"
                  onChange={(e) => {
                    setPassword(e.target.value);
                    clearMessages();
                  }}
                  className="w-full h-12 sm:h-13 px-4 pr-12 rounded-xl border border-slate-200 bg-white text-base text-slate-900 font-medium placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition cursor-pointer"
                >
                  {showPassword ? (
                    <Eye className="w-5 h-5" />
                  ) : (
                    <EyeOff className="w-5 h-5" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer select-none text-base font-medium text-slate-600 hover:text-slate-800 transition">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="mt-1 h-4 w-4 shrink-0 mr-2"
                />
                <span>Remember me</span>
              </label>

              {ENABLE_FORGOT_PASSWORD && (
                <button
                  type="button"
                  onClick={() => {
                    clearMessages();
                    setResetEmail(email);
                    setViewMode("forgot-email");
                  }}
                  className="text-sm font-bold text-[#00338d] hover:underline transition cursor-pointer"
                >
                  Forgot password?
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-13 sm:h-14 bg-[#00338d] hover:bg-[#002470] active:bg-[#001d5c] disabled:opacity-60 disabled:cursor-not-allowed text-white font-extrabold text-sm sm:text-base rounded-xl transition cursor-pointer mt-3 shadow-sm"
            >
              {loading ? "Signing in…" : "Sign in"}
            </button>
          </form>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          1.5 TWO-STEP LOGIN VERIFICATION (MFA)
      ───────────────────────────────────────────────────────────── */}
      {viewMode === "mfa-verify" && (
        <div className="space-y-6">
          <div className="space-y-1.5">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Two-Step Verification
            </h2>
            <p className="text-sm sm:text-base text-slate-500 font-medium">
              Enter the 6-digit code we just sent to{" "}
              <span className="font-bold text-slate-700">{email}</span>.
            </p>
          </div>

          {errorMsg && <AlertDiv type="error" message={errorMsg} />}
          {successMsg && <AlertDiv type="success" message={successMsg} />}

          <form onSubmit={handleVerifyMfa} className="space-y-5">
            <div className="space-y-2">
              <label
                htmlFor="mfaCode"
                className="block text-sm sm:text-base font-bold text-slate-800"
              >
                Verification Code
              </label>
              <div className="relative">
                <input
                  id="mfaCode"
                  type="text"
                  maxLength={6}
                  value={otpCode}
                  placeholder="Enter 6-digit code"
                  onChange={(e) => {
                    setOtpCode(e.target.value.replace(/\D/g, ""));
                    clearMessages();
                  }}
                  className="w-full h-12 sm:h-13 px-4 pr-12 rounded-xl border border-slate-200 bg-white text-sm sm:text-base text-slate-900 font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                  <KeyRound className="w-5 h-5" />
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-13 sm:h-14 bg-[#00338d] hover:bg-[#002470] active:bg-[#001d5c] disabled:opacity-60 disabled:cursor-not-allowed text-white font-extrabold text-sm sm:text-base rounded-xl transition cursor-pointer mt-3 shadow-sm"
            >
              {loading ? "Verifying…" : "Verify & Sign in"}
            </button>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={handleLogin} // Re-trigger the login API to send a new code
                className="text-xs font-bold text-[#00338d] hover:underline transition cursor-pointer"
              >
                Resend Code
              </button>

              <button
                type="button"
                onClick={() => {
                  clearMessages();
                  setViewMode("login");
                }}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 transition cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign in
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          2. FORGOT PASSWORD - REQUEST CODE
      ───────────────────────────────────────────────────────────── */}
      {viewMode === "forgot-email" && (
        <div className="space-y-6">
          <div className="space-y-1.5">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Forgot password?
            </h2>
            <p className="text-sm sm:text-base text-slate-500 font-medium">
              Enter your registered email address and we'll send you a
              verification code to reset your password.
            </p>
          </div>

          {errorMsg && <AlertDiv type="error" message={errorMsg} />}

          <form onSubmit={handleSendResetCode} className="space-y-5">
            <div className="space-y-2">
              <label
                htmlFor="resetEmail"
                className="block text-sm sm:text-base font-bold text-slate-800"
              >
                Registered Email
              </label>
              <div className="relative">
                <input
                  id="resetEmail"
                  type="email"
                  autoComplete="email"
                  value={resetEmail}
                  placeholder="Enter your email address"
                  onChange={(e) => {
                    setResetEmail(e.target.value);
                    clearMessages();
                  }}
                  className="w-full h-12 sm:h-13 px-4 pr-12 rounded-xl border border-slate-200 bg-white text-sm sm:text-base text-slate-900 font-medium placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                  <Mail className="w-5 h-5" />
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-13 sm:h-14 bg-[#00338d] hover:bg-[#002470] active:bg-[#001d5c] disabled:opacity-60 disabled:cursor-not-allowed text-white font-extrabold text-sm sm:text-base rounded-xl transition cursor-pointer mt-3 shadow-sm"
            >
              {loading ? "Sending code…" : "Send Verification Code"}
            </button>

            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => {
                  clearMessages();
                  setViewMode("login");
                }}
                className="inline-flex items-center gap-2 text-sm font-bold text-slate-600 hover:text-slate-900 transition cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" /> Back to Sign in
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          3. FORGOT PASSWORD - SET NEW PASSWORD
      ───────────────────────────────────────────────────────────── */}
      {viewMode === "forgot-reset" && (
        <div className="space-y-6">
          <div className="space-y-1.5">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Set new password
            </h2>
            <p className="text-sm text-slate-500 font-medium">
              Enter the code sent to{" "}
              <span className="font-bold text-slate-700">{resetEmail}</span> and
              choose a new password.
            </p>
          </div>

          {errorMsg && <AlertDiv type="error" message={errorMsg} />}
          {successMsg && <AlertDiv type="success" message={successMsg} />}

          {devOtp && (
            <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-xl flex items-center justify-between text-xs text-blue-900">
              <span>
                Verification Code:{" "}
                <strong className="font-mono text-sm tracking-wider text-blue-700">
                  {devOtp}
                </strong>
              </span>
              <span className="text-[10px] bg-blue-200/60 text-blue-800 font-bold px-2 py-0.5 rounded-full">
                Testing
              </span>
            </div>
          )}

          <form onSubmit={handleResetPassword} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="otpCode"
                className="block text-xs sm:text-sm font-bold text-slate-800"
              >
                Verification Code (6-digit)
              </label>
              <div className="relative">
                <input
                  id="otpCode"
                  type="text"
                  maxLength={6}
                  value={otpCode}
                  placeholder="Enter 6-digit code"
                  onChange={(e) => {
                    setOtpCode(e.target.value.replace(/\D/g, ""));
                    clearMessages();
                  }}
                  className="w-full h-11 sm:h-12 px-4 pr-12 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                  <KeyRound className="w-4 h-4" />
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="newPassword"
                className="block text-xs sm:text-sm font-bold text-slate-800"
              >
                New Password
              </label>
              <div className="relative">
                <input
                  id="newPassword"
                  type={showNewPassword ? "text" : "password"}
                  value={newPassword}
                  placeholder="Enter new password (min. 6 characters)"
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    clearMessages();
                  }}
                  className="w-full h-11 sm:h-12 px-4 pr-12 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 font-medium placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition cursor-pointer"
                >
                  {showNewPassword ? (
                    <Eye className="w-4 h-4" />
                  ) : (
                    <EyeOff className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="confirmPassword"
                className="block text-xs sm:text-sm font-bold text-slate-800"
              >
                Confirm New Password
              </label>
              <div className="relative">
                <input
                  id="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  value={confirmPassword}
                  placeholder="Confirm your new password"
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    clearMessages();
                  }}
                  className="w-full h-11 sm:h-12 px-4 pr-12 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 font-medium placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition cursor-pointer"
                >
                  {showConfirmPassword ? (
                    <Eye className="w-4 h-4" />
                  ) : (
                    <EyeOff className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-13 sm:h-14 bg-[#00338d] hover:bg-[#002470] active:bg-[#001d5c] disabled:opacity-60 disabled:cursor-not-allowed text-white font-extrabold text-sm sm:text-base rounded-xl transition cursor-pointer mt-3 shadow-sm"
            >
              {loading ? "Resetting password…" : "Reset Password"}
            </button>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => {
                  clearMessages();
                  setViewMode("forgot-email");
                }}
                className="text-xs font-bold text-[#00338d] hover:underline transition cursor-pointer"
              >
                Resend Code
              </button>

              <button
                type="button"
                onClick={() => {
                  clearMessages();
                  setViewMode("login");
                }}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 transition cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign in
              </button>
            </div>
          </form>
        </div>
      )}

      {toast && (
        <Toast
          type={toast.type}
          message={toast.message}
          onClose={() => setToast(null)}
        />
      )}
    </>
  );
}
