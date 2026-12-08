"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { callBackend } from "@/lib/helpers";

function SSOSuccessHandler() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const exchangeSSO = async () => {
      const code = searchParams.get("code");

      if (!code) {
        router.replace("/login?error=sso_failed");
        return;
      }

      try {
        const { data, res } = await callBackend("exchange-code/","POST",{ code });

        if (data.error || res.status !== 200) {
          router.replace("/login?error=sso_failed");
          return;
        }

        const userData = data.data as any;

        localStorage.setItem("access_token", userData["access"]);
        localStorage.setItem("refresh_token", userData["refresh"]);
        localStorage.setItem("current_role", userData["current_role"]);
        localStorage.setItem("roles", JSON.stringify(userData["roles"]));
        localStorage.setItem("permissions", JSON.stringify(userData["permissions"]));
        localStorage.setItem("first_login", userData["first_login"]);
        localStorage.setItem("first_name", userData["first_name"]);
        localStorage.setItem("last_name", userData["last_name"]);
        localStorage.setItem("id", userData["id"]);
        // Duplicate token to cookie so Next.js middleware can read it server-side
        document.cookie = `auth_token=${userData["access"]}; path=/; samesite=lax; max-age=${60 * 60 * 24 * 7}`;

        window.history.replaceState({}, "", "/sso/success");

        const savedPath = sessionStorage.getItem("redirect-after-login") || "/dashboard";
        sessionStorage.removeItem("redirect-after-login");
        router.replace(savedPath);
      } catch (err) {
        console.error("SSO EXCHANGE ERROR:", err);
        router.replace("/login?error=sso_failed");
      }
    };

    exchangeSSO();
  }, [searchParams, router]);

  return <p>Completing sign-in, please wait…</p>;
}

export default function SSOSuccessPage() {
  return (
    <Suspense fallback={<p>Loading...</p>}>
      <SSOSuccessHandler />
    </Suspense>
  );
}