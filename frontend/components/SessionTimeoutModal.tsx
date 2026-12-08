'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, Clock, LogOut, RefreshCw } from 'lucide-react';

interface SessionTimeoutModalProps {
  isOpen: boolean;
  onContinue: () => Promise<void>;
  onLogout: () => void;
}

export default function SessionTimeoutModal({
  isOpen,
  onContinue,
  onLogout,
}: SessionTimeoutModalProps) {
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setSecondsLeft(60);
      return;
    }

    // Live countdown timer while popup is open
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          onLogout(); // Auto logout if user ignores modal and timer reaches 0
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isOpen, onLogout]);

  if (!isOpen) return null;

  const handleContinueClick = async () => {
    try {
      setRefreshing(true);
      await onContinue();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className='fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4'>
      <div className='w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#00072D] p-6 shadow-2xl text-slate-900 dark:text-slate-100 space-y-4'>
        {/* Header Icon */}
        <div className='flex items-center gap-3'>
          <div className='flex h-11 w-11 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400'>
            <AlertTriangle className='h-6 w-6' />
          </div>
          <div>
            <h3 className='text-lg font-bold'>Session Expiring Soon</h3>
            <p className='text-xs text-slate-500 dark:text-slate-400'>
              Inactivity & Token Expiration Warning
            </p>
          </div>
        </div>

        {/* Message */}
        <p className='text-sm text-slate-600 dark:text-slate-300 leading-relaxed'>
          Your current security session is about to end. For your protection,
          you will be automatically logged out in{' '}
          <strong className='text-red-600 dark:text-red-400 font-mono text-base'>
            {secondsLeft}s
          </strong>{' '}
          unless you choose to continue.
        </p>

        {/* Progress bar */}
        <div className='w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden'>
          <div
            className='h-full bg-amber-500 transition-all duration-1000 ease-linear'
            style={{ width: `${(secondsLeft / 60) * 100}%` }}
          />
        </div>

        {/* Action Buttons */}
        <div className='flex items-center gap-3 pt-2'>
          <button
            type='button'
            onClick={onLogout}
            disabled={refreshing}
            className='flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer'
          >
            <LogOut className='h-4 w-4' />
            Log Out
          </button>

          <button
            type='button'
            onClick={() => void handleContinueClick()}
            disabled={refreshing}
            className='flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#00338d] hover:bg-[#002470] text-white text-sm font-semibold transition cursor-pointer shadow-sm disabled:opacity-50'
          >
            {refreshing ? (
              <>
                <RefreshCw className='h-4 w-4 animate-spin' />
                Extending...
              </>
            ) : (
              <>
                <Clock className='h-4 w-4' />
                Continue Session
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
