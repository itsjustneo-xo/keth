"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const IDLE_TIMEOUT = 15 * 60 * 1000; 
const WARNING_THRESHOLD = 15 * 1000; 
const LAST_ACTIVITY_KEY = "last-activity";
const LOGOUT_KEY = "trigger-logout";

export function useIdleLogout() {
  const router = useRouter();
  const [showWarning, setShowWarning] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);

  useEffect(() => {
    const updateActivity = () => {
      localStorage.setItem(LAST_ACTIVITY_KEY, Date.now().toString());
      setShowWarning(false); 
    };

    const triggerLogout = () => {
      const currentPath = window.location.pathname;
      sessionStorage.setItem("redirect-after-login", currentPath);
      const now = Date.now().toString();
      localStorage.setItem(LOGOUT_KEY, now);
      router.push("/logout");
    };

    const checkIdle = () => {
      const last = parseInt(localStorage.getItem(LAST_ACTIVITY_KEY) || "0", 10);
      const timeSinceLastActivity = Date.now() - last;
      const timeUntilLogout = IDLE_TIMEOUT - timeSinceLastActivity;

      if (timeSinceLastActivity > IDLE_TIMEOUT) {
        triggerLogout();
      } else if (timeUntilLogout <= WARNING_THRESHOLD) {
        setShowWarning(true);
        setTimeLeft(Math.ceil(timeUntilLogout / 1000)); 
      } else {
        setShowWarning(false);
      }
    };

    const activityEvents = ["mousemove", "keydown", "click", "touchstart"];
    activityEvents.forEach((e) => window.addEventListener(e, updateActivity));
    
    updateActivity();
    const interval = setInterval(checkIdle, 5000); 

    const handleStorage = (e: StorageEvent) => {
      if (e.key === LOGOUT_KEY) {
        sessionStorage.setItem("redirect-after-login", window.location.pathname);
        router.push("/logout");
      }
    };

    window.addEventListener("storage", handleStorage);

    return () => {
      clearInterval(interval);
      activityEvents.forEach((e) =>
        window.removeEventListener(e, updateActivity)
      );
      window.removeEventListener("storage", handleStorage);
    };
  }, [router]);

  const extendSession = () => {
    localStorage.setItem(LAST_ACTIVITY_KEY, Date.now().toString());
    setShowWarning(false);
  };

  return {
    showWarning,
    timeLeft,
    extendSession
  };
}