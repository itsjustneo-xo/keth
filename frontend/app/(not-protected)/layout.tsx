"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Image from "next/image";
import { formatAppPath } from "@/lib/paths";

/* ─────────────────────────────────────────────
   Dashboard Mockup Illustration
───────────────────────────────────────────── */
const DashboardMockup = () => (
  <div className="relative w-full max-w-[560px] mx-auto select-none transform scale-80 origin-top mb-5">
    {/* Faint decorative circles behind card */}
    <div className="absolute -left-20 top-12 w-44 h-44 rounded-full border border-blue-200/40 pointer-events-none" />
    <div className="absolute -left-32 top-0 w-64 h-64 rounded-full border border-blue-200/20 pointer-events-none" />

    {/* ── Floating Enterprise UI Widgets ── */}

    {/* Widget 1: Search Bar (Top Left) */}
    <div className="absolute -left-4 sm:-left-8 -top-6 z-20 w-44 sm:w-48 bg-white/95 backdrop-blur-md rounded-xl shadow-lg border border-slate-100/80 px-3 py-2 flex items-center gap-2 transform -rotate-1 hover:rotate-0 transition duration-300">
      <svg
        className="w-4 h-4 text-slate-400 shrink-0"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
        />
      </svg>
      <div className="h-2 w-20 sm:w-24 rounded-full bg-slate-200/80" />
      <span className="ml-auto w-4 h-4 rounded-full bg-blue-100 flex items-center justify-center text-[7px] text-blue-600 font-bold">
        ⌘K
      </span>
    </div>

    {/* Widget 2: Tasks Completed Badge (Top Right) */}
    <div className="absolute -right-4 sm:-right-8 -top-8 z-20 bg-white/95 backdrop-blur-md rounded-2xl shadow-lg border border-slate-100/80 p-3 flex items-center gap-3 transform rotate-2 hover:rotate-0 transition duration-300">
      <div className="w-8 h-8 rounded-xl bg-teal-50 flex items-center justify-center shrink-0">
        <svg
          className="w-4 h-4 text-teal-500"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="2.5"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
      </div>
      <div>
        <p className="text-[10px] font-bold text-slate-700 leading-none">
          Task Hub
        </p>
        <p className="text-[9px] text-teal-600 font-bold mt-1">14 / 16 Done</p>
      </div>
    </div>

    {/* Widget 3: Team Avatars Group (Bottom Left) */}
    <div className="absolute -left-4 sm:-left-8 bottom-12 z-20 bg-white/95 backdrop-blur-md rounded-2xl shadow-lg border border-slate-100/80 p-2.5 flex items-center -space-x-2 transform -rotate-2 hover:rotate-0 transition duration-300">
      {["AB", "SS", "MR", "JD"].map((initials, idx) => (
        <span
          key={initials}
          className={`w-6 h-6 rounded-full text-white font-bold flex items-center justify-center text-[7px] border-2 border-white shrink-0 ${
            idx === 0
              ? "bg-blue-500"
              : idx === 1
                ? "bg-teal-500"
                : idx === 2
                  ? "bg-violet-500"
                  : "bg-slate-400"
          }`}
        >
          {initials}
        </span>
      ))}
      <span className="w-6 h-6 rounded-full bg-slate-100 text-slate-600 font-bold flex items-center justify-center text-[7px] border-2 border-white shrink-0">
        +3
      </span>
    </div>

    {/* Widget 4: Recent Activity Card (Bottom Right) */}
    <div className="absolute -right-4 sm:-right-8 bottom-10 z-20 w-44 sm:w-48 bg-white/95 backdrop-blur-md rounded-2xl shadow-lg border border-slate-100/80 p-3 space-y-2 transform rotate-1 hover:rotate-0 transition duration-300">
      <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
        <span className="text-[9px] font-extrabold text-slate-500 uppercase tracking-wider">
          Activity Log
        </span>
        <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
      </div>
      <div className="space-y-1.5">
        <div className="flex items-start gap-1.5">
          <span className="text-blue-500 text-[8px] mt-0.5">●</span>
          <p className="text-[8px] text-slate-600 font-medium leading-tight">
            Sarah completed Project Scope
          </p>
        </div>
        <div className="flex items-start gap-1.5">
          <span className="text-teal-500 text-[8px] mt-0.5">●</span>
          <p className="text-[8px] text-slate-600 font-medium leading-tight">
            Mike pushed code to staging
          </p>
        </div>
      </div>
    </div>

    {/* Main mockup card */}
    <div className="bg-white rounded-2xl shadow-xl border border-slate-200/60 overflow-visible px-6 pt-5 pb-6 relative z-10">
      {/* Window controls row */}
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-slate-200" />
          <span className="w-2.5 h-2.5 rounded-full bg-slate-200" />
          <span className="w-2.5 h-2.5 rounded-full bg-slate-200" />
        </div>
        <span className="w-2.5 h-2.5 rounded-full bg-blue-400" />
      </div>

      {/* Placeholder header lines */}
      <div className="space-y-2 mb-5">
        <div className="h-2.5 w-32 rounded-full bg-slate-100" />
        <div className="h-2 w-48 rounded-full bg-slate-100" />
        <div className="h-2 w-40 rounded-full bg-slate-100" />
      </div>

      {/* Content area */}
      <div className="flex gap-5">
        {/* Ascending bar chart */}
        <div className="flex items-end gap-1.5 h-24 shrink-0 pb-1">
          <span
            className="w-4 sm:w-5 rounded-md bg-blue-100"
            style={{ height: "22%" }}
          />
          <span
            className="w-4 sm:w-5 rounded-md bg-blue-200"
            style={{ height: "42%" }}
          />
          <span
            className="w-4 sm:w-5 rounded-md bg-blue-300"
            style={{ height: "60%" }}
          />
          <span
            className="w-4 sm:w-5 rounded-md bg-blue-400"
            style={{ height: "76%" }}
          />
          <span
            className="w-4 sm:w-5 rounded-md bg-blue-600"
            style={{ height: "94%" }}
          />
        </div>

        <div className="flex-1 space-y-4">
          {/* Segmented horizontal status bar */}
          <div className="space-y-2">
            <div className="h-2 w-28 rounded-full bg-slate-100" />
            <div className="flex rounded-full overflow-hidden h-3.5 gap-px">
              <div className="bg-slate-300" style={{ width: "18%" }} />
              <div className="bg-blue-400" style={{ width: "36%" }} />
              <div className="bg-violet-400" style={{ width: "26%" }} />
              <div className="bg-teal-400" style={{ width: "20%" }} />
            </div>
            {/* Legend dots */}
            <div className="flex gap-2.5 flex-wrap mt-1">
              {[
                { color: "bg-slate-300", label: "Open" },
                { color: "bg-blue-400", label: "In Progress" },
                { color: "bg-violet-400", label: "Delayed" },
                { color: "bg-teal-400", label: "Done" },
              ].map(({ color, label }) => (
                <span
                  key={label}
                  className="flex items-center gap-1 text-[8.5px] text-slate-400 font-semibold"
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${color} inline-block`}
                  />
                  {label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Separator */}
      <div className="border-t border-slate-100 my-4" />

      {/* Mini Employee Task Distribution Table */}
      <div className="space-y-2.5">
        <h4 className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">
          Employee Task Distribution & Status
        </h4>

        <div className="border border-slate-100 rounded-xl overflow-hidden">
          <table className="w-full text-left text-[9.5px] border-collapse">
            <thead>
              <tr className="bg-[#0b286e] text-white font-semibold">
                <th className="px-3 py-1.5">Employee</th>
                <th className="px-2.5 py-1.5 text-center">Assigned</th>
                <th className="px-3 py-1.5">Status breakdown</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {[
                {
                  name: "John Doe",
                  count: "8",
                  colors: [
                    "bg-slate-300",
                    "bg-blue-400",
                    "bg-violet-400",
                    "bg-teal-400",
                  ],
                  widths: ["25%", "37%", "13%", "25%"],
                },
                {
                  name: "Sarah Smith",
                  count: "5",
                  colors: ["bg-slate-300", "bg-blue-400", "bg-teal-400"],
                  widths: ["20%", "40%", "40%"],
                },
                {
                  name: "Mike Ross",
                  count: "12",
                  colors: [
                    "bg-slate-300",
                    "bg-blue-400",
                    "bg-violet-400",
                    "bg-teal-400",
                  ],
                  widths: ["25%", "42%", "17%", "16%"],
                },
              ].map((emp, idx) => (
                <tr key={idx} className="hover:bg-slate-50/50">
                  <td className="px-3 py-2 font-medium text-slate-700 flex items-center gap-1.5">
                    <span className="w-4 h-4 rounded-full bg-slate-100 text-slate-600 font-bold flex items-center justify-center text-[7.5px] shrink-0">
                      {emp.name
                        .split(" ")
                        .map((n) => n[0])
                        .join("")}
                    </span>
                    {emp.name}
                  </td>
                  <td className="px-2.5 py-2 text-center text-slate-600 font-bold">
                    {emp.count}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex h-2 rounded-full overflow-hidden w-24 gap-px bg-slate-100">
                      {emp.colors.map((c, i) => (
                        <div
                          key={i}
                          className={c}
                          style={{ width: emp.widths[i] }}
                        />
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
);

/* ─────────────────────────────────────────────
   Layout
───────────────────────────────────────────── */
export default function LoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
    const token = localStorage.getItem("access_token");

    if (token && pathname === "/login") {
      const savedPath = sessionStorage.getItem("redirect-after-login");
      sessionStorage.removeItem("redirect-after-login");

      // ✅ formatAppPath automatically validates and applies the prefix
      window.location.replace(formatAppPath(savedPath));
    }
  }, [pathname]);
  if (!isClient) return null;

  return (
    <>
      <style>
        {`
        /* Force all login/email text inputs to have white background and dark text under all states (typed or autofilled) */
        html body input:not([type="checkbox"]):not([type="radio"]),
        html body input:not([type="checkbox"]):not([type="radio"]):-webkit-autofill,
        html body input:not([type="checkbox"]):not([type="radio"]):-webkit-autofill:hover,
        html body input:not([type="checkbox"]):not([type="radio"]):-webkit-autofill:focus,
        html body input:not([type="checkbox"]):not([type="radio"]):-webkit-autofill:active,
        html body input:not([type="checkbox"]):not([type="radio"]):-internal-autofill-selected {
          background-color: #ffffff !important;
          color: #0f172a !important;
          -webkit-text-fill-color: #0f172a !important;
          -webkit-box-shadow: 0 0 0 1000px #ffffff inset !important;
          box-shadow: 0 0 0 1000px #ffffff inset !important;
          transition: background-color 9999s ease-in-out 0s;
        }

        /* Abstract Blueprint grid pattern at 2-3% opacity */
        .blueprint-grid {
          background-size: 50px 50px;
          background-image: 
            linear-gradient(to right, rgba(0, 51, 141, 0.02) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(0, 51, 141, 0.02) 1px, transparent 1px);
        }
      `}
      </style>

      <div className="h-[100dvh] w-full flex flex-col bg-white overflow-hidden">
        {/* ── Top Header Bar ── */}
        <header className="w-full bg-[#0B286E] border-b border-white/10 px-6 sm:px-10 py-3.5 flex items-center gap-3 shrink-0 z-30 shadow-md">
          <div>
            <p className="text-xs sm:text-sm font-extrabold text-white tracking-wider leading-none">
              KETH
            </p>
            <p className="text-[10px] sm:text-[11px] text-slate-200 leading-tight mt-0.5 font-medium">
              Kool Enterprise Task Hub
            </p>
          </div>
        </header>

        {/* ── Body ── */}
        <div className="flex flex-1 relative overflow-y-auto overflow-x-hidden bg-white">
          {/* ── Left Panel ── */}
          <div
            className="flex flex-col w-[50%] shrink-0 relative overflow-hidden isolate z-10"
            style={{
              background:
                "linear-gradient(145deg, rgba(238,243,252,0.85) 0%, rgba(221,232,248,0.85) 55%, rgba(205,217,242,0.85) 100%)",
            }}
          >
            {/* Blueprint Grid pattern overlay confined strictly to the Left Panel */}
            <div className="absolute inset-0 w-full h-full pointer-events-none opacity-[0.25] z-0 blueprint-grid" />

            <div className="flex-1 flex flex-col justify-center items-center pr-8 pr-16 py-4 relative z-10">
              <div className="w-full max-w-[540px] flex flex-col justify-center gap-4">
                {/* Heading block */}
                <div className="space-y-4">
                  <div>
                    <h1 className="text-4xl font-extrabold text-slate-900 leading-tight">
                      Welcome to
                    </h1>
                    <h1 className="text-5xl font-extrabold text-[#00338d] leading-none">
                      KETH
                    </h1>
                    <p className="text-base font-medium text-slate-600 mt-2">
                      Kool Enterprise Task Hub
                    </p>
                  </div>

                  {/* Feature callout */}
                  <div className="flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-white shadow-sm flex items-center justify-center shrink-0">
                      <div className="w-7 h-7 rounded-full bg-[#00338d] flex items-center justify-center">
                        <svg
                          className="w-3.5 h-3.5 text-white"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth="3"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M5 13l4 4L19 7"
                          />
                        </svg>
                      </div>
                    </div>
                    <p className="text-sm text-slate-600 font-medium leading-relaxed">
                      Track tasks. Collaborate seamlessly.
                      <br />
                      Deliver with excellence.
                    </p>
                  </div>

                  {/* Three Small Feature Highlights with Icons */}
                  <div className="flex items-center gap-2.5 pt-1 flex-wrap">
                    {[
                      { label: "Track Projects", icon: "📊" },
                      { label: "Manage Tasks", icon: "✅" },
                      { label: "Collaborate", icon: "👥" },
                    ].map((f) => (
                      <div
                        key={f.label}
                        className="flex items-center gap-1.5 text-[10px] font-bold text-slate-700 bg-white/80 backdrop-blur-xs px-2.5 py-1.5 rounded-xl border border-slate-100/60 shadow-xs"
                      >
                        <span className="text-xs shrink-0">{f.icon}</span>
                        <span>{f.label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Dashboard mockup */}
                <DashboardMockup />
              </div>
            </div>

            {/* Footer */}
            <div className="absolute bottom-0 left-0 px-16 py-4 text-[11px] text-slate-500 z-10">
              © 2026 All rights reserved.
            </div>
          </div>

          {/* ── Right Panel ── */}
          <div className="flex-1 bg-white flex flex-col justify-center items-center px-16 py-4 relative z-10">
            {/* New full-height dot pattern behind the login card */}
            <div
              className="absolute inset-0 w-full h-full pointer-events-none z-0"
              style={{
                backgroundImage:
                  "radial-gradient(circle, #00338d 1.5px, transparent 1.5px)",
                backgroundSize: "16px 16px",
                opacity: 0.65 /* Increased opacity so they are clearly visible */,
                maskImage:
                  "radial-gradient(circle at 50% 50%, rgba(0,0,0,0.8) 0%, rgba(0,0,0,0.05) 100%)",
                WebkitMaskImage:
                  "radial-gradient(circle at 50% 50%, rgba(0,0,0,0.8) 0%, rgba(0,0,0,0.05) 100%)",
              }}
            />

            <div className="w-full max-w-[460px] relative z-10">
              {/* Sign-in card — naturally sizes to fit content */}
              <div className="border border-slate-200 rounded-2xl shadow-lg p-7 sm:p-10 bg-white flex flex-col gap-6">
                <div className="flex-1 flex flex-col justify-center">
                  {children}
                </div>
                {/* Need help — integrated cleanly at card bottom */}
                <p className="text-center text-base text-slate-500 pt-5 border-t border-slate-100 font-medium">
                  {/* Need help?{' '} */}
                  <a
                    href="#"
                    className="text-blue-600 hover:underline font-semibold"
                    onClick={(e) => e.preventDefault()}
                  >
                    {/* Contact your administrator */}
                  </a>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
