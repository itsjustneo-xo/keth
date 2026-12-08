'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Clock } from 'lucide-react';
import { formatAppPath } from '@/lib/paths';

interface SessionCountdownProps {
  /** Key name where your access token is stored (default: 'access_token') */
  tokenKey?: string;
  /** Optional callback to run when session hits 00:00 (e.g., clear tokens & redirect) */
  onExpire?: () => void;
}

export default function SessionCountdown({
  tokenKey = 'access_token',
  onExpire,
}: SessionCountdownProps) {
  const router = useRouter();
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [expiryTimeMs, setExpiryTimeMs] = useState<number | null>(null);

  // 1. Helper to safely extract and decode JWT expiry from either storage target
  const loadTokenExpiry = useCallback(() => {
    if (typeof window === 'undefined') return;

    // Check localStorage first (Remembered), then sessionStorage (Temporary tab)
    const token =
      window.localStorage.getItem(tokenKey) ||
      window.sessionStorage.getItem(tokenKey);

    if (!token) {
      setExpiryTimeMs(null);
      setTimeLeft(null);
      return;
    }

    try {
      // Base64URL-safe decoding (- -> + and _ -> /)
      const base64Url = token.split('.')[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const decodedJson = JSON.parse(atob(base64));

      if (decodedJson.exp) {
        setExpiryTimeMs(decodedJson.exp * 1000);
      }
    } catch (err) {
      console.error('Failed to parse JWT for session timer:', err);
      setExpiryTimeMs(null);
      setTimeLeft(null);
    }
  }, [tokenKey]);

  // 2. Load token on mount & listen for 'keth-session-refreshed' events from RoleContext
  useEffect(() => {
    loadTokenExpiry();

    window.addEventListener('keth-session-refreshed', loadTokenExpiry);
    window.addEventListener('storage', loadTokenExpiry);

    return () => {
      window.removeEventListener('keth-session-refreshed', loadTokenExpiry);
      window.removeEventListener('storage', loadTokenExpiry);
    };
  }, [loadTokenExpiry]);

  // 3. Live 1-second countdown interval
  useEffect(() => {
    if (!expiryTimeMs) return;

    const updateTimer = () => {
      const remainingMs = expiryTimeMs - Date.now();
      const remainingSeconds = Math.floor(remainingMs / 1000);

      if (remainingSeconds <= 0) {
        setTimeLeft(0);
        if (onExpire) {
          onExpire();
        } else {
          // Default auto-logout behavior: purge both storages and redirect via app path
          const authKeys = [
            'access_token',
            'refresh_token',
            'id',
            'first_name',
            'last_name',
            'email',
          ];
          authKeys.forEach((key) => {
            window.localStorage.removeItem(key);
            window.sessionStorage.removeItem(key);
          });

          window.location.href = formatAppPath('/login');
        }
      } else {
        setTimeLeft(remainingSeconds);
      }
    };

    updateTimer();
    const intervalId = setInterval(updateTimer, 1000);

    return () => clearInterval(intervalId);
  }, [expiryTimeMs, onExpire]);

  if (timeLeft === null) return null;

  // 4. Format remaining seconds into MM:SS (or HH:MM:SS if > 1 hour)
  const hours = Math.floor(timeLeft / 3600);
  const minutes = Math.floor((timeLeft % 3600) / 60);
  const seconds = timeLeft % 60;

  const formattedTime =
    hours > 0
      ? `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
      : `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  // 5. Color warning: turn orange under 5 mins, red under 1 min
  const isCritical = timeLeft < 60;
  const isWarning = timeLeft < 300 && !isCritical;

  const badgeColor = isCritical
    ? 'bg-red-500/20 text-red-300 border-red-500/40 animate-pulse'
    : isWarning
      ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
      : 'bg-white/5 text-slate-300 border-white/10';

  return (
    <div
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium shadow-sm transition-colors ${badgeColor}`}
      title='Time remaining until your session expires'
    >
      <Clock className='h-3.5 w-3.5' />
      <span>Session: {formattedTime}</span>
    </div>
  );
}
