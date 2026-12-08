"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { fetchMe, clearTokens, refreshUserSession } from "@/lib/api";
import { rolePermissions } from "@/lib/rbac";
import type { AppUser, RoleName } from "@/lib/types";
import { formatAppPath } from "@/lib/paths";
import SessionTimeoutModal from "@/components/SessionTimeoutModal";

interface RoleContextValue {
  role: RoleName;
  setRole: (role: RoleName) => void;
  roles: RoleName[];
  currentUser: AppUser;
  permissions: (typeof rolePermissions)[RoleName];
  refreshCurrentUser: () => Promise<void>;
  isReady: boolean;
}

const RoleContext = createContext<RoleContextValue | null>(null);

const ALL_ROLES: RoleName[] = ["Super Admin", "Project Manager", "Resource"];

const DEFAULT_USER: AppUser = {
  id: "0",
  name: "Guest User",
  email: "guest@local",
  role: "Resource",
};

export function RoleProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<AppUser>(DEFAULT_USER);
  const [role, setRoleState] = useState<RoleName>("Resource");
  const [isReady, setIsReady] = useState(false);
  const [showSessionModal, setShowSessionModal] = useState(false);

  const refreshCurrentUser = async () => {
    if (typeof window !== "undefined") {
      // Must check both storage targets:
      const token =
        window.localStorage.getItem("access_token") ||
        window.sessionStorage.getItem("access_token");

      if (!token) {
        setCurrentUser(DEFAULT_USER);
        setRoleState("Resource");
        setIsReady(true);
        return;
      }
    }

    try {
      const user = await fetchMe();

      setCurrentUser(user);
      setRoleState(user.role);
    } catch {
      setCurrentUser(DEFAULT_USER);
      setRoleState("Resource");
    } finally {
      setIsReady(true);
    }
  };

  useEffect(() => {
    void refreshCurrentUser();
  }, []);

  const setRole = (nextRole: RoleName) => {
    // Role is backend-driven. This setter is kept for component compatibility.
    setRoleState(nextRole);
  };

  useEffect(() => {
    const interval = setInterval(() => {
      const token =
        window.localStorage.getItem("access_token") ||
        window.sessionStorage.getItem("access_token");

      if (!token) {
        console.log(
          "❌ No access_token found in localStorage or sessionStorage",
        );
        return;
      }

      try {
        const base64 = token
          .split(".")[1]
          .replace(/-/g, "+")
          .replace(/_/g, "/");
        const payload = JSON.parse(atob(base64));

        if (!payload.exp) {
          console.log('❌ Token has no "exp" claim:', payload);
          return;
        }

        const expiryMs = payload.exp * 1000;
        const timeRemainingMs = expiryMs - Date.now();
        const secondsLeft = Math.round(timeRemainingMs / 1000);

        if (secondsLeft <= 60 && secondsLeft > 0) {
          setShowSessionModal(true);
        } else if (secondsLeft <= 0) {
          setShowSessionModal(true);
        }
      } catch (err) {
        console.error("❌ Failed to decode JWT payload:", err);
      }
    }, 3000);

    return () => clearInterval(interval);
  }, []);

  const handleContinueSession = async () => {
    const success = await refreshUserSession();
    if (success) {
      setShowSessionModal(false);
      await refreshCurrentUser();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("keth-session-refreshed"));
        window.dispatchEvent(new Event("storage"));
      }
    } else {
      handleLogoutSession();
    }
  };

  const handleLogoutSession = () => {
    setShowSessionModal(false);
    clearTokens();
    if (typeof window !== "undefined") {
      window.location.href = formatAppPath("/login");
    }
  };

  const value = useMemo<RoleContextValue>(
    () => ({
      role,
      setRole,
      roles: [role, ...ALL_ROLES.filter((item) => item !== role)],
      currentUser,
      permissions: rolePermissions[role],
      refreshCurrentUser,
      isReady,
    }),
    [role, currentUser, isReady],
  );

  return (
    <RoleContext.Provider value={value}>
      {children}
      {/* ✅ RENDER MODAL GLOBALLY FOR ALL PROTECTED PAGES: */}
      <SessionTimeoutModal
        isOpen={showSessionModal}
        onContinue={handleContinueSession}
        onLogout={handleLogoutSession}
      />
    </RoleContext.Provider>
  );
}

export function useRole() {
  const context = useContext(RoleContext);
  if (!context) {
    throw new Error("useRole must be used within RoleProvider");
  }
  return context;
}
