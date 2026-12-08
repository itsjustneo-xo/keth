"use client";

import { useRouter } from "next/navigation";

export default function ComingSoonPage() {
  const router = useRouter();
  return (
    <div className="min-h-screen flex items-center justify-center bg-white dark:bg-slate-900 transition-all">
      <div className="text-center px-6">
        <h1 className="text-4xl font-extrabold text-brand dark:text-blue-300 mb-4">
          Coming Soon
        </h1>

        <p className="text-slate-600 dark:text-slate-300 mb-8 text-sm max-w-md mx-auto">
          We are currently enhancing this feature to deliver a more refined and
          seamless experience. Please check back soon for updates.
        </p>

        <div className="flex justify-center">
          <button
            onClick={() => router.push("/")}
            className="rounded-full px-6 py-2 text-sm text-white bg-brand-blue cursor-pointer transition"
          >
            Go Home
          </button>
        </div>
      </div>
    </div>
  );
}
