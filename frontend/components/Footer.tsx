"use client";
import { usePathname, useRouter } from "next/navigation";

export default function Footer() {
  const pathname = usePathname();
  const isHome = pathname === "/";

  return (
    <footer
      className={`w-full h-10 grid place-items-center text-center text-[13px] px-4 py-2 bg-[#F9FAFB] dark:bg-[#020617] text-neutral-800 dark:text-white`}
    >
      © {new Date().getFullYear()} | All rights reserved |{" "}
      {process.env.NEXT_PUBLIC_VERSION || "v3.1.0"}
    </footer>
  );
}
