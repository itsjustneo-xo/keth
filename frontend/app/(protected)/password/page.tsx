"use client";

import { useState } from "react";
import { Eye, EyeOff } from "@deemlol/next-icons";
import LoadingOverlay from "@/components/LoadingOverlay";
import { callBackend } from "@/lib/helpers";
import AlertDiv from "@/components/AlertDiv";
import Toast from "@/components/Toast";
import { useRouter } from "next/navigation";

export default function PasswordPage() {
  const router = useRouter();

  const [showOldPassword, setShowOldPassword] = useState(false);
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{
    type: "success" | "error" | "warning" | "info";
    message: string;
  } | null>(null);

  async function handleChangePassword() {
    setLoading(true);
    setErrorMsg("");
    setToast(null);

    try {
      if (!newPassword) return setErrorMsg("Please enter a new password");
      if (!confirmPassword) return setErrorMsg("Please confirm the password");
      if (!oldPassword) return setErrorMsg("Please enter your old password");
      if (newPassword !== confirmPassword)
        return setErrorMsg("Passwords don't match");

      const payload = {
        current_password: oldPassword,
        new_password: newPassword,
      };
      const { data } = await callBackend(
        "auth/reset-password/",
        "POST",
        payload,
      );

      const res = (data as any)?.data || data;

      if (res?.status === false || (data as any)?.status === false) {
        setErrorMsg(res.error);
        setLoading(false);
        return;
      }

      setToast({
        type: "success",
        message: "Password updated successfully. Logging out...",
      });
      setOldPassword("");
      setNewPassword("");
      setConfirmPassword("");

      setTimeout(() => router.replace("/logout"), 1500);
    } catch (e) {
      console.error("CHANGE PASSWORD ERROR:", e);
      setErrorMsg("Something went wrong!");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {loading && (
        <div className="fixed inset-0 z-50">
          <LoadingOverlay />
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleChangePassword();
        }}
        className="w-full"
      >
        <div className="mb-8">
          <h1 className="text-3xl font-semibold tracking-tight text-gray-900 dark:text-white">
            Change Password
          </h1>

          <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
            Update your password to keep your account secure.
          </p>
        </div>

        {errorMsg && (
          <div className="mb-5">
            <AlertDiv type="error" message={errorMsg} />
          </div>
        )}

        <div
          className="
          rounded-2xl
          border
          border-gray-200
          dark:border-gray-800
          bg-white
          dark:bg-gray-900
          shadow-sm
        "
        >
          <div className="p-6 sm:p-8 space-y-6">
            {/* Current Password */}
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                Current Password
              </label>

              <div className="relative">
                <input
                  type={showOldPassword ? "text" : "password"}
                  placeholder="Enter current password"
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                  className="
                  cursor-pointer
                  h-11
                  w-full
                  rounded-xl
                  border
                  border-gray-300
                  dark:border-gray-700
                  bg-white
                  dark:bg-gray-950
                  px-4
                  pr-11
                  text-sm
                  text-gray-900
                  dark:text-white
                  placeholder:text-gray-400
                  transition-all
                  focus:border-[#00338D]
                  focus:ring-4
                  focus:ring-[#00338D]/10
                  outline-none
                "
                />

                <button
                  type="button"
                  onClick={() => setShowOldPassword(!showOldPassword)}
                  className="
                  cursor-pointer
                  absolute
                  right-3
                  top-1/2
                  -translate-y-1/2
                  text-gray-400
                  hover:text-[#00338D]
                  transition-colors
                "
                >
                  {showOldPassword ? (
                    <Eye className="size-4" />
                  ) : (
                    <EyeOff className="size-4" />
                  )}
                </button>
              </div>
            </div>

            {/* New Password */}
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                New Password
              </label>

              <div className="relative">
                <input
                  type={showNewPassword ? "text" : "password"}
                  placeholder="Enter new password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="
                  cursor-pointer
                  h-11
                  w-full
                  rounded-xl
                  border
                  border-gray-300
                  dark:border-gray-700
                  bg-white
                  dark:bg-gray-950
                  px-4
                  pr-11
                  text-sm
                  text-gray-900
                  dark:text-white
                  placeholder:text-gray-400
                  transition-all
                  focus:border-[#00338D]
                  focus:ring-4
                  focus:ring-[#00338D]/10
                  outline-none
                "
                />

                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="
                  cursor-pointer
                  absolute
                  right-3
                  top-1/2
                  -translate-y-1/2
                  text-gray-400
                  hover:text-[#00338D]
                "
                >
                  {showNewPassword ? (
                    <Eye className="size-4" />
                  ) : (
                    <EyeOff className="size-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Confirm Password */}
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                Confirm New Password
              </label>

              <div className="relative">
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Confirm new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="
                  cursor-pointer
                  h-11
                  w-full
                  rounded-xl
                  border
                  border-gray-300
                  dark:border-gray-700
                  bg-white
                  dark:bg-gray-950
                  px-4
                  pr-11
                  text-sm
                  text-gray-900
                  dark:text-white
                  placeholder:text-gray-400
                  transition-all
                  focus:border-[#00338D]
                  focus:ring-4
                  focus:ring-[#00338D]/10
                  outline-none
                "
                />

                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="
                  cursor-pointer
                  absolute
                  right-3
                  top-1/2
                  -translate-y-1/2
                  text-gray-400
                  hover:text-[#00338D]
                "
                >
                  {showConfirmPassword ? (
                    <Eye className="size-4" />
                  ) : (
                    <EyeOff className="size-4" />
                  )}
                </button>
              </div>
            </div>
          </div>

          <div
            className="
            flex
            justify-end
            gap-3
            border-t
            border-gray-200
            dark:border-gray-800
            px-6
            py-4
          "
          >
            <button
              type="button"
              onClick={() => router.back()}
              className="
              cursor-pointer
              h-10
              rounded-xl
              border
              border-gray-300
              dark:border-gray-700
              px-5
              text-sm
              font-medium
              text-gray-700
              dark:text-gray-300
              hover:bg-gray-50
              dark:hover:bg-gray-800
              transition-colors
            "
            >
              Cancel
            </button>

            <button
              type="submit"
              className="
              cursor-pointer
              h-10
              rounded-xl
              bg-[#00338D]
              px-5
              text-sm
              font-semibold
              text-white
              hover:bg-[#002970]
              transition-colors
              shadow-sm
            "
            >
              Update Password
            </button>
          </div>
        </div>
      </form>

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
