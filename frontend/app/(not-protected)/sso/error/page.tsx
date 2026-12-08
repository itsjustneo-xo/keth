"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function SSOErrorPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/login?error=SSO_Failed");
  },[])

  return (
    <div>
      <h2>SSO Login Failed</h2>
      <p>Something went wrong during Microsoft sign-in.</p>
    </div>
  );
}



