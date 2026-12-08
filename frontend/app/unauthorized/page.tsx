"use client";
import { ShieldAlert, Mail, Home, ClipboardList } from "lucide-react";
import { useRouter } from "next/navigation";

export default function UnauthorizedPage() {
  const router = useRouter();

  return (
    <main className="flex-1 overflow-y-auto bg-slate-50 dark:bg-slate-950 flex items-center justify-center min-h-full">
      <div className="max-w-130 w-full text-center px-6 space-y-6">
        <div className="flex justify-center">
          <ShieldAlert
            size={80}
            strokeWidth={1.5}
            className="text-red-500 drop-shadow-[0_4px_6px_rgba(239,68,68,0.2)]"
          />
        </div>
        <div className="space-y-3">
          <h2 className="text-3xl font-bold text-slate-800 dark:text-white tracking-tight">
            Access Denied
          </h2>
          <div className="h-1 w-16 bg-rose-500 mx-auto rounded-full" />
        </div>
        <p className="text-[13px] text-slate-600 dark:text-slate-400 font-medium leading-relaxed">
          Unauthorized access to this project, please contact your{" "}
          <span className="font-bold text-slate-800 dark:text-white">
            GSSR Coordinator
          </span>{" "}
          for access or click
        </p>
        <div className="flex justify-center">
          <a
            href="mailto:go-fmipgsolutionrevi@brand.com"
            className="inline-flex items-center gap-2 bg-pacific-blue hover:-translate-y-px  transition-all text-white font-bold text-[13px] px-4 py-1.5 rounded-lg no-underline"
          >
            <Mail size={14} strokeWidth={2} />
            GISG Solution review mailbox
          </a>
        </div>
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-center gap-3">
          <button
            onClick={() => router.push("/requests")}
            className="inline-flex items-center gap-2.5 bg-brand-blue  hover:-translate-y-px transition-all text-white font-bold text-[13px] px-8 py-3 rounded-[10px] cursor-pointer border-none"
          >
            <ClipboardList size={16} strokeWidth={2} />
            Go to Requests
          </button>
          <button
            onClick={() => router.push("/")}
            className="inline-flex items-center gap-2.5 bg-brand-blue  hover:-translate-y-px  transition-all text-white font-bold text-[13px] px-8 py-3 rounded-[10px] cursor-pointer border-none"
          >
            <Home size={16} strokeWidth={2} />
            Go to Home
          </button>
        </div>
      </div>
    </main>
  );
}
