"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Menu,
  LogOut,
  Maximize2,
  Minimize2,
  Moon,
  Sun,
  Lock,
} from "lucide-react";
import Tooltip from "@/components/Tooltip";
import ErrorOverlay from "@/components/ErrorOverlay";
import ProfilePopup from "@/components/ProfilePopup";
import NotificationBell from "./NotificationBell";
import { useRole } from "@/lib/RoleContext";
import { clearAuth } from "@/lib/api";
import SessionCountdown from "@/components/SessionCountdown";

interface HeaderProps {
  sidebarOpen?: boolean;
  setSidebarOpen?: (value: boolean) => void;
}

export default function Header({
  sidebarOpen = false,
  setSidebarOpen,
}: HeaderProps) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const { role, currentUser } = useRole();
  const [mounted, setMounted] = useState(false);

  const [error, setError] = useState("");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showPopup, setShowPopup] = useState(false);
  const [displayName, setDisplayName] = useState(currentUser.name);

  useEffect(() => {
    const firstName = globalThis.localStorage?.getItem("first_name");
    const lastName = globalThis.localStorage?.getItem("last_name");
    const fallbackName = currentUser.name;
    const nextName =
      firstName || lastName
        ? `${firstName ?? ""} ${lastName ?? ""}`.trim()
        : fallbackName;
    setDisplayName(nextName);
    globalThis.localStorage?.setItem("current_role", role);
  }, [currentUser.name, role]);

  useEffect(() => {
    setMounted(true);
  }, []);

  const initials = useMemo(() => {
    const parts = displayName.split(" ").filter(Boolean);
    if (parts.length === 0) return "TC";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }, [displayName]);

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.();
      setIsFullscreen(true);
      return;
    }

    void document.exitFullscreen?.();
    setIsFullscreen(false);
  }

  function handleLogout() {
    clearAuth();
    router.push("/login");
  }

  if (!mounted) {
    return (
      <button className="rounded-md p-2" suppressHydrationWarning>
        <div className="h-5 w-5" />
      </button>
    );
  }

  return (
    <>
      {error && <ErrorOverlay error={error} onClose={() => setError("")} />}
      <ProfilePopup
        isOpen={showPopup}
        onClose={() => setShowPopup(false)}
        onError={setError}
      />

      <header className="fixed left-0 right-0 top-0 z-[9999] flex h-16 items-center justify-between border-b border-white/10 bg-[#0B286E] px-4 shadow-md dark:bg-[#00072D] md:pl-2 md:pr-8">
        <div className="flex items-center gap-3 text-sm font-medium text-white">
          <button
            onClick={() => setSidebarOpen?.(!sidebarOpen)}
            className="flex h-12 w-12 items-center justify-center rounded-md text-white transition-colors hover:bg-white/20 active:bg-white/30 cursor-pointer"
            aria-label="Toggle sidebar"
          >
            <Menu className="h-6 w-6" />
          </button>
          <div className="flex h-9 min-w-[5.5rem] items-center justify-center rounded-md border border-white/15 bg-white/10 px-3 text-sm font-semibold tracking-wide">
            KETH
          </div>
          <div className="hidden sm:block">
            <p className="text-lg font-bold">Kool Enterprise Task Hub</p>
          </div>
        </div>

        <div className="flex items-center space-x-3 sm:space-x-4">
          <SessionCountdown tokenKey="access_token" />
          <NotificationBell />
          <div className="flex items-center space-x-3 border-r border-white/10 pr-4">
            <Tooltip text="Full Screen">
              <button
                onClick={toggleFullscreen}
                className="rounded-md p-1.5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
              >
                {isFullscreen ? (
                  <Minimize2 className="h-5 w-5" />
                ) : (
                  <Maximize2 className="h-5 w-5" />
                )}
              </button>
            </Tooltip>

            <Tooltip
              text={
                resolvedTheme === "dark"
                  ? "Toggle Light Mode"
                  : "Toggle Dark Mode"
              }
            >
              <button
                onClick={() =>
                  setTheme(resolvedTheme === "dark" ? "light" : "dark")
                }
                className="rounded-md p-1.5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
              >
                {resolvedTheme === "dark" ? (
                  <Sun className="h-5 w-5" />
                ) : (
                  <Moon className="h-5 w-5" />
                )}
              </button>
            </Tooltip>

            <Tooltip text="Change Password">
              <button
                onClick={() => {
                  router.push("/password");
                }}
                className="rounded-md p-1.5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <Lock className="h-5 w-5" />
              </button>
            </Tooltip>

            <Tooltip text="Logout">
              <button
                onClick={handleLogout}
                className="flex items-center justify-center rounded-md p-1.5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <LogOut className="h-5 w-5" />
              </button>
            </Tooltip>
          </div>

          <button
            className="group flex items-center gap-3 pl-2"
            onClick={() => setShowPopup((value) => !value)}
          >
            <div className="hidden text-right leading-none sm:block">
              <p className="text-xs font-bold text-white transition-colors group-hover:text-blue-200">
                {displayName}
              </p>
              <p className="mt-0.5 text-[10px] font-medium text-slate-400">
                {role}
              </p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full border-[3px] border-white bg-blue-100 text-xs font-bold text-blue-700 shadow-sm transition-transform group-hover:scale-105">
              {initials}
            </div>
          </button>
        </div>
      </header>
    </>
  );
}
