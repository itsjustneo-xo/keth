'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowRight, RefreshCcw } from 'lucide-react';
import LoadingOverlay from '@/components/LoadingOverlay';
import AlertDiv from '@/components/AlertDiv';
import { useTheme } from 'next-themes';
import { callBackend } from '@/lib/helpers';
import Tooltip from '@/components/Tooltip';
import { useRouter } from 'next/navigation';

export default function OTPVerify() {
  const { setTheme } = useTheme();
  const router = useRouter();

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [otp, setOtp] = useState(['', '', '', '']);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const [isClient, setIsClient] = useState(false);
  const [resendCooldown, setResendCooldown] = useState<any>(300);

  useEffect(() => {
    setTheme('light');
    setIsClient(true);
    const storedEmail = localStorage.getItem('email');
    setEmail(storedEmail);
    if (!storedEmail) router.replace('/login');
  }, [router, setTheme]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev: any) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const formatCooldown = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    return `${m} minute(s)`;
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    index: number,
  ) => {
    const val = e.target.value;
    if (!/^\d?$/.test(val)) return;
    const updatedOtp = [...otp];
    updatedOtp[index] = val;
    setOtp(updatedOtp);
    if (val && index < 3) inputRefs.current[index + 1]?.focus();
  };

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    index: number,
  ) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      const updatedOtp = [...otp];
      if (otp[index] === '') {
        if (index > 0) {
          updatedOtp[index - 1] = '';
          setOtp(updatedOtp);
          inputRefs.current[index - 1]?.focus();
        }
      } else {
        updatedOtp[index] = '';
        setOtp(updatedOtp);
      }
    } else if (/^[0-9]$/.test(e.key)) {
      e.preventDefault();
      const updatedOtp = [...otp];
      updatedOtp[index] = e.key;
      setOtp(updatedOtp);
      if (index < 3) inputRefs.current[index + 1]?.focus();
    }
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) =>
    e.target.select();

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 4);
    const newOtp = [...otp];
    text.split('').forEach((char, idx) => {
      newOtp[idx] = char;
      if (inputRefs.current[idx]) inputRefs.current[idx]!.value = char;
    });
    setOtp(newOtp);
  };

  const handleVerify = async () => {
    if (otp.includes('')) {
      setErrorMsg('Please enter all 4 digits');
      return;
    }
    try {
      setLoading(true);
      const code = otp.join('');
      const { data } = await callBackend(
        'verify/',
        'POST',
        { otp: code, email },
        false,
      );
      if (data.error) {
        setErrorMsg(data.error);
        setLoading(false);
        return;
      }

      const respData = data.data as any;
      localStorage.setItem('access_token', respData['access']);
      localStorage.setItem('refresh_token', respData['refresh']);
      localStorage.setItem('current_role', respData['current_role']);
      localStorage.setItem('roles', JSON.stringify(respData['roles']));
      localStorage.setItem(
        'permissions',
        JSON.stringify(respData['permissions']),
      );
      localStorage.setItem('first_login', respData['first_login']);
      localStorage.setItem('first_name', respData['first_name']);
      localStorage.setItem('last_name', respData['last_name']);
      localStorage.setItem('id', respData['id']);
      localStorage.setItem('email', respData['email']);
      // Duplicate token to cookie so Next.js middleware can read it server-side
      document.cookie = `auth_token=${respData['access']}; path=/; samesite=lax; max-age=${60 * 60 * 24 * 7}`;
      router.replace('/dashboard');
    } catch (err) {
      console.error('OTP ERROR:', err);
      setErrorMsg('Something went wrong!');
      setLoading(false);
    }
  };

  const handleResend = async () => {
    try {
      setLoading(true);
      const { data } = await callBackend('resend/', 'POST', { email }, false);
      setLoading(false);
      if (data.error) {
        setErrorMsg(data.error);
        return;
      }
      if (data.message) {
        setErrorMsg(data.message);
        setOtp(['', '', '', '']);
        setResendCooldown(300);
      }
    } catch (err) {
      console.error('OTP RESEND ERROR:', err);
      setErrorMsg('Something went wrong!');
      setLoading(false);
    }
  };

  const maskedEmail = email
    ? email.replace(
        /^(.{2})(.*)(@.*)$/,
        (_, a, b, c) => a + '*'.repeat(b.length) + c,
      )
    : '';

  if (!isClient)
    return (
      <div className='fixed inset-0 z-50 w-full h-full'>
        <LoadingOverlay />
      </div>
    );

  return (
    <>
      {loading && (
        <div className='fixed inset-0 z-50 w-full h-full overflow-hidden'>
          <LoadingOverlay />
        </div>
      )}

      <div className='gisg-root w-full space-y-5'>
        <div className='mb-5'>
          <h3 className='text-xl font-bold tracking-tight text-white flex items-center gap-3'>
            Two-Factor Authentication
            <span className='h-[1px] w-6 bg-white/20' />
          </h3>
          <p className='text-[11px] text-white/40 mt-1.5'>
            A 4-digit code was sent to{' '}
            <span className='text-cyan-300'>{maskedEmail}</span>
          </p>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await handleVerify();
          }}
          className='w-full flex flex-col gap-4'
        >
          {errorMsg && <AlertDiv type='error' message={errorMsg} />}

          <div className='space-y-1.5'>
            <label className='gisg-label block'>Verification code</label>
            <div className='w-full flex gap-3 justify-center'>
              {[0, 1, 2, 3].map((index) => (
                <input
                  key={index}
                  ref={(el) => {
                    inputRefs.current[index] = el;
                  }}
                  type='text'
                  inputMode='numeric'
                  maxLength={1}
                  value={otp[index]}
                  onChange={(e) => {
                    handleChange(e, index);
                    setErrorMsg('');
                  }}
                  onKeyDown={(e) => handleKeyDown(e, index)}
                  onFocus={handleFocus}
                  onPaste={handlePaste}
                  className={`otp-cell${otp[index] ? ' filled' : ''}`}
                />
              ))}
            </div>
          </div>
          <Tooltip text='Verify OTP'>
            <button
              type='submit'
              className='gisg-btn-primary w-full py-3 cursor-pointer rounded-xl flex items-center justify-center gap-2.5 text-[10px] uppercase tracking-[2px] mt-1'
            >
              Verify Code
              <ArrowRight className='size-3.5' />
            </button>
          </Tooltip>
        </form>
        <div className='flex items-center justify-center gap-2 pt-1'>
          <span className='text-[11px] text-white/30'>
            Didn't receive a code?
          </span>
          {resendCooldown > 0 ? (
            <span className='text-[11px] text-white/30'>
              Resend in{' '}
              <span className='text-cyan-300/60'>
                {formatCooldown(resendCooldown)}
              </span>
            </span>
          ) : (
            <Tooltip text='Resend OTP via email'>
              <button
                onClick={async (e) => {
                  e.preventDefault();
                  await handleResend();
                }}
                className='text-cyan-300 text-[11px] underline underline-offset-2 cursor-pointer flex items-center gap-1 hover:text-cyan-200 transition'
              >
                <RefreshCcw className='size-3' />
                Resend
              </button>
            </Tooltip>
          )}
        </div>
      </div>
    </>
  );
}
