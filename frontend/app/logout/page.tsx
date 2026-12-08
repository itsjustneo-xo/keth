"use client";

import LoadingOverlay from "@/components/LoadingOverlay";
import { callBackend } from "@/lib/helpers";
import { useEffect, useRef } from "react";
import { ROUTES } from "@/lib/paths";

export default function LogoutPage() {
  const hasLoggedOut = useRef(false);

  useEffect(() => {
    if (hasLoggedOut.current) return;

    const logoutAndRedirect = async () => {
      hasLoggedOut.current = true;
      try {
        const { data } = await callBackend("logout/", "POST", {}, false);
        if (data.error) {
          console.log("LOGOUT ERROR:", data.error);
        }
      } catch (e) {
        console.log("LOGOUT ERROR:", e);
      } finally {
        const lastActivity = localStorage.getItem("last-activity");
        const returnRoute = sessionStorage.getItem("redirect-after-login");
        localStorage.clear();
        sessionStorage.setItem("redirect-after-login", returnRoute || "/");
        localStorage.setItem("last-activity", lastActivity || "");
        // Clear the auth cookie so middleware redirects to login
        document.cookie = "auth_token=; path=/; max-age=0; samesite=lax";
        window.location.href = ROUTES.LOGIN;
      }
    };

    logoutAndRedirect();
  }, []);

  return (
    <>
      <LoadingOverlay />
      <div className="relative bg-linear-to-tr from-brand-blue to-dark-blue w-full h-full grid place-items-center md:p-12 lg:p-14"></div>
    </>
  );
}
