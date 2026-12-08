'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Bell,
  Check,
  CheckCheck,
  Trash2,
  Search,
  Loader2,
  CircleDot,
  CheckCircle2,
  ClipboardList,
  AlertCircle,
} from 'lucide-react';
import Tooltip from '@/components/Tooltip';
import { callBackend } from '@/lib/helpers';
import type { NotificationItem } from '@/lib/types';

interface BackendNotification {
  id: number;
  message: string;
  task: number | null;
  is_read: boolean;
  created_at: string;
}

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'all' | 'unread'>('all');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [rawNotifications, setRawNotifications] = useState<BackendNotification[]>([]);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const btnRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim().toLowerCase()), 180);
    return () => clearTimeout(timer);
  }, [search]);

  // Fetch notifications from backend
  const fetchNotifications = async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const { data } = await callBackend('/notifications/');
      if (data.status && Array.isArray(data.data)) {
        setRawNotifications(data.data as BackendNotification[]);
      } else {
        setRawNotifications([]);
        if (data.message) setFetchError(data.message);
      }
    } catch {
      setRawNotifications([]);
      setFetchError('Failed to load notifications.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchNotifications();
    // Poll every 30 seconds for new notifications
    const interval = setInterval(() => {
      void fetchNotifications();
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  // Close popover on outside click
  useEffect(() => {
    function onDocClick(event: MouseEvent) {
      const target = event.target as Node;
      if (!panelRef.current || !btnRef.current) return;
      if (panelRef.current.contains(target) || btnRef.current.contains(target)) return;
      setOpen(false);
    }
    if (open) document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  // Close popover on Escape key
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    if (open) document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  // Auto focus search input when opened
  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 50);
  }, [open]);

  // Mark single notification as read
  const handleMarkAsRead = async (id: number, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    try {
      await callBackend(`/notifications/${id}/read/`, 'POST');
      setRawNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)),
      );
    } catch (err) {
      console.error('Failed to mark notification read:', err);
    }
  };

  // Mark all notifications as read
  const handleMarkAllRead = async () => {
    try {
      setActionLoading(true);
      await callBackend('/notifications/read_all/', 'POST');
      setRawNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch (err) {
      console.error('Failed to mark all read:', err);
    } finally {
      setActionLoading(false);
    }
  };

  // Clear all notifications
  const handleClearAll = async () => {
    try {
      setActionLoading(true);
      await callBackend('/notifications/clear_all/', 'POST');
      setRawNotifications([]);
    } catch (err) {
      console.error('Failed to clear all notifications:', err);
    } finally {
      setActionLoading(false);
    }
  };

  // Format timestamp helper
  const formatTimeAgo = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMins / 60);
      const diffDays = Math.floor(diffHours / 24);

      if (diffMins < 1) return 'Just now';
      if (diffMins < 60) return `${diffMins}m ago`;
      if (diffHours < 24) return `${diffHours}h ago`;
      if (diffDays === 1) return 'Yesterday';
      if (diffDays < 7) return `${diffDays}d ago`;
      return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    } catch {
      return '';
    }
  };

  // Filter & process items
  const mappedNotifications: NotificationItem[] = useMemo(() => {
    return rawNotifications.map((item) => {
      let title = 'System Notification';
      if (item.message.toLowerCase().includes('task')) title = 'Task Notification';
      else if (item.message.toLowerCase().includes('project')) title = 'Project Update';

      return {
        id: String(item.id),
        title,
        detail: item.message,
        link: item.task ? `/tasks/${item.task}` : '/tasks',
        unread: !item.is_read,
        createdAt: item.created_at,
        taskId: item.task,
      };
    });
  }, [rawNotifications]);

  const unreadCount = useMemo(() => {
    return mappedNotifications.filter((item) => item.unread).length;
  }, [mappedNotifications]);

  const filteredItems = useMemo(() => {
    return mappedNotifications.filter((item) => {
      if (activeTab === 'unread' && !item.unread) return false;
      if (debouncedSearch) {
        const text = `${item.title} ${item.detail}`.toLowerCase();
        return text.includes(debouncedSearch);
      }
      return true;
    });
  }, [mappedNotifications, activeTab, debouncedSearch]);

  const highlight = (text: string) => {
    if (!debouncedSearch) return text;
    const idx = text.toLowerCase().indexOf(debouncedSearch);
    if (idx === -1) return text;

    const before = text.slice(0, idx);
    const match = text.slice(idx, idx + debouncedSearch.length);
    const after = text.slice(idx + debouncedSearch.length);

    return (
      <>
        {before}
        <mark className='rounded bg-amber-200 text-slate-900 font-semibold dark:bg-amber-300/40 dark:text-white px-0.5'>
          {match}
        </mark>
        {after}
      </>
    );
  };

  return (
    <div className='relative'>
      <Tooltip text='Notifications'>
        <button
          ref={btnRef}
          type='button'
          aria-haspopup='dialog'
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
          className='relative rounded-md p-1.5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white cursor-pointer'
        >
          <Bell className='h-5 w-5' />
          {unreadCount > 0 && (
            <span className='absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white shadow-sm ring-2 ring-blue-900'>
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>
      </Tooltip>

      {open && (
        <div
          ref={panelRef}
          role='dialog'
          aria-label='Notifications'
          tabIndex={-1}
          className='absolute right-0 mt-2.5 w-80 sm:w-96 rounded-2xl border border-slate-200/80 bg-white text-slate-900 shadow-2xl ring-1 ring-black/5 dark:border-slate-800 dark:bg-slate-900 dark:text-white z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200'
        >
          {/* Header */}
          <div className='border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 px-4 py-3'>
            <div className='flex items-center justify-between'>
              <div className='flex items-center gap-2'>
                <span className='text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5'>
                  Notifications
                </span>
                {unreadCount > 0 && (
                  <span className='rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/60 dark:text-blue-200 px-2 py-0.5 text-[11px] font-semibold'>
                    {unreadCount} new
                  </span>
                )}
              </div>

              <div className='flex items-center gap-1.5'>
                {unreadCount > 0 && (
                  <Tooltip text='Mark all as read'>
                    <button
                      type='button'
                      disabled={actionLoading}
                      onClick={handleMarkAllRead}
                      className='p-1 rounded-md text-slate-500 hover:text-blue-600 hover:bg-slate-200/60 dark:text-slate-400 dark:hover:text-blue-400 dark:hover:bg-slate-800 transition cursor-pointer text-xs flex items-center gap-1 font-medium'
                    >
                      <CheckCheck className='w-4 h-4' />
                    </button>
                  </Tooltip>
                )}

                {mappedNotifications.length > 0 && (
                  <Tooltip text='Clear all notifications'>
                    <button
                      type='button'
                      disabled={actionLoading}
                      onClick={handleClearAll}
                      className='p-1 rounded-md text-slate-500 hover:text-red-600 hover:bg-slate-200/60 dark:text-slate-400 dark:hover:text-red-400 dark:hover:bg-slate-800 transition cursor-pointer text-xs flex items-center gap-1 font-medium'
                    >
                      <Trash2 className='w-4 h-4' />
                    </button>
                  </Tooltip>
                )}
              </div>
            </div>

            {/* Filter Tabs & Search */}
            <div className='mt-3 flex items-center justify-between gap-2'>
              <div className='flex rounded-lg bg-slate-200/60 dark:bg-slate-800 p-0.5 text-xs font-semibold'>
                <button
                  type='button'
                  onClick={() => setActiveTab('all')}
                  className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                    activeTab === 'all'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  All ({mappedNotifications.length})
                </button>
                <button
                  type='button'
                  onClick={() => setActiveTab('unread')}
                  className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                    activeTab === 'unread'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  Unread ({unreadCount})
                </button>
              </div>

              {mappedNotifications.length > 3 && (
                <div className='relative flex-1 max-w-[120px] sm:max-w-[140px]'>
                  <Search className='absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400' />
                  <input
                    ref={inputRef}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder='Filter...'
                    className='w-full rounded-lg border border-slate-200 bg-white py-1 pl-7 pr-2 text-xs text-slate-800 outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white'
                  />
                </div>
              )}
            </div>
          </div>

          {/* List Content */}
          <div className='max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60'>
            {loading && mappedNotifications.length === 0 && (
              <div className='px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400 flex flex-col items-center gap-2'>
                <Loader2 className='h-5 w-5 animate-spin text-blue-600' />
                <span>Loading notifications…</span>
              </div>
            )}

            {fetchError && !loading && (
              <div className='px-4 py-6 text-center text-xs text-red-500 dark:text-red-400 flex items-center justify-center gap-2'>
                <AlertCircle className='h-4 w-4' />
                <span>{fetchError}</span>
              </div>
            )}

            {!loading && !fetchError && filteredItems.length === 0 && (
              <div className='px-4 py-10 text-center text-xs text-slate-400 dark:text-slate-500 flex flex-col items-center justify-center gap-2'>
                <div className='h-10 w-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400'>
                  <Bell className='h-5 w-5' />
                </div>
                <span className='font-medium text-slate-600 dark:text-slate-300'>
                  {debouncedSearch
                    ? `No notifications matching "${debouncedSearch}"`
                    : activeTab === 'unread'
                    ? 'No unread notifications'
                    : 'No notifications yet'}
                </span>
                <span className='text-[11px] text-slate-400'>
                  Important updates regarding tasks and projects will appear here.
                </span>
              </div>
            )}

            {filteredItems.map((item) => (
              <div
                key={item.id}
                className={`group relative transition-colors ${
                  item.unread
                    ? 'bg-blue-50/40 hover:bg-blue-50 dark:bg-blue-950/20 dark:hover:bg-blue-950/30'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <Link
                  href={item.link}
                  onClick={() => {
                    if (item.unread) {
                      void handleMarkAsRead(Number(item.id));
                    }
                    setOpen(false);
                  }}
                  className='flex items-start gap-3 px-4 py-3'
                >
                  <div className='mt-0.5 shrink-0'>
                    {item.unread ? (
                      <span className='flex h-7 w-7 items-center justify-center rounded-full bg-blue-100 text-blue-600 dark:bg-blue-900/60 dark:text-blue-300'>
                        <ClipboardList className='h-3.5 w-3.5' />
                      </span>
                    ) : (
                      <span className='flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500'>
                        <CheckCircle2 className='h-3.5 w-3.5' />
                      </span>
                    )}
                  </div>

                  <div className='min-w-0 flex-1 pr-4'>
                    <div className='flex items-center justify-between gap-1'>
                      <p className='text-xs font-bold text-slate-900 dark:text-white truncate'>
                        {highlight(item.title)}
                      </p>
                      {item.createdAt && (
                        <span className='text-[10px] text-slate-400 shrink-0 font-medium'>
                          {formatTimeAgo(item.createdAt)}
                        </span>
                      )}
                    </div>
                    <p className='mt-0.5 text-xs text-slate-600 dark:text-slate-300 leading-snug line-clamp-2'>
                      {highlight(item.detail)}
                    </p>
                  </div>
                </Link>

                {item.unread && (
                  <button
                    type='button'
                    title='Mark as read'
                    onClick={(e) => handleMarkAsRead(Number(item.id), e)}
                    className='absolute right-2 top-3 opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-blue-600 transition cursor-pointer'
                  >
                    <CircleDot className='w-3.5 h-3.5 text-blue-500' />
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* Footer */}
          <div className='border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 px-4 py-2 text-center'>
            <Link
              href='/tasks'
              onClick={() => setOpen(false)}
              className='text-xs font-bold text-[#00338d] hover:underline dark:text-blue-400 transition inline-block'
            >
              View all tasks & updates →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
