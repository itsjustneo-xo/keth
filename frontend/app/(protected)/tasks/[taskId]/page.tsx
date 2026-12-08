"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useParams } from "next/navigation";
import {
  ArrowDown,
  Ban,
  FileText,
  Lock,
  MessageSquare,
  Paperclip,
  Pencil,
  Reply,
  Send,
  Smile,
  Trash2,
  X,
} from "lucide-react";

import Breadcrumbs from "@/components/Breadcrumbs";
import LoadingOverlay from "@/components/LoadingOverlay";
import Toast from "@/components/Toast";
import Badge from "@/components/Badge";
import {
  callBackend,
  formatTaskCategory,
  formatDate,
  validateAttachmentFile,
  formatAttachmentUrl,
} from "@/lib/helpers";
import { mapTask, type BackendTask } from "@/lib/api";
import type { Task } from "@/lib/types";

/* -------------------------------------------------------------------------- */
/*                                    Types                                   */
/* -------------------------------------------------------------------------- */

type ToastState = {
  type: "success" | "error" | "warning" | "info";
  message: string;
};

type DiscussionUser = {
  id: number;
  name: string;
  username: string;
  initials: string;
};

type DiscussionAttachment = {
  id: number;
  name: string;
  url: string;
  content_type: string;
  size: number;
  is_image: boolean;
  width: number | null;
  height: number | null;
};

type DiscussionReaction = {
  emoji: string;
  count: number;
  reacted_by_me: boolean;
  users: { id: number; name: string }[];
};

type DiscussionParent = {
  id: number;
  author: DiscussionUser | null;
  snippet: string;
  has_attachments: boolean;
  is_deleted: boolean;
};

type DiscussionMessage = {
  id: number;
  task: number;
  author: DiscussionUser | null;
  body: string;
  parent: DiscussionParent | null;
  mentions: DiscussionUser[];
  attachments: DiscussionAttachment[];
  reactions: DiscussionReaction[];
  created_at: string;
  updated_at: string;
  edited_at: string | null;
  is_edited: boolean;
  is_deleted: boolean;
  is_mine: boolean;
  can_edit: boolean;
  can_delete: boolean;
};

/* -------------------------------------------------------------------------- */
/*                                  Constants                                 */
/* -------------------------------------------------------------------------- */

const REACTION_CHOICES = ["👍", "❤️", "😂", "🎉", "👀", "✅"];
const MAX_FILES = 10;
const PAGE_SIZE = 30;
const POLL_INTERVAL_MS = 5000;
const GROUP_GAP_MS = 5 * 60 * 1000;

/* -------------------------------------------------------------------------- */
/*                                   Helpers                                  */
/* -------------------------------------------------------------------------- */

function extractError(
  source: unknown,
  fallback = "Something went wrong.",
): string {
  if (!source) return fallback;
  if (typeof source === "string") return source;

  const obj = source as Record<string, any>;
  const payload = obj.response?.data ?? obj;

  if (typeof payload === "string") return payload;
  if (payload?.error && typeof payload.error === "object") {
    return extractError(payload.error, fallback);
  }
  for (const key of ["error", "detail", "message"]) {
    if (typeof payload?.[key] === "string") return payload[key];
  }

  const first = Object.values(payload ?? {}).find(
    (v) => typeof v === "string" || Array.isArray(v),
  );
  if (typeof first === "string") return first;
  if (Array.isArray(first) && typeof first[0] === "string") return first[0];
  return fallback;
}

function mergeMessages(
  current: DiscussionMessage[],
  incoming: DiscussionMessage[],
): DiscussionMessage[] {
  const safeCurrent = Array.isArray(current) ? current : [];
  const safeIncoming = Array.isArray(incoming) ? incoming : [];

  const map = new Map<number, DiscussionMessage>();

  safeCurrent.forEach((message) => {
    if (message && typeof message.id === "number") {
      map.set(message.id, message);
    }
  });

  safeIncoming.forEach((message) => {
    if (message && typeof message.id === "number") {
      map.set(message.id, message);
    }
  });

  return Array.from(map.values()).sort((a, b) => a.id - b.id);
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function dayLabel(iso: string) {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Finds an in-progress "@query" ending at the caret. */
function detectMention(value: string, caret: number) {
  const upto = value.slice(0, caret);
  const at = upto.lastIndexOf("@");
  if (at === -1) return null;
  if (at > 0 && !/\s/.test(upto[at - 1])) return null;

  const query = upto.slice(at + 1);
  if (/\s/.test(query) || query.length > 25) return null;
  return { start: at, query };
}

function renderBody(message: DiscussionMessage, mine: boolean) {
  const names = message.mentions
    .map((m) => m.name)
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);

  if (names.length === 0) return message.body;

  const regex = new RegExp(`(@(?:${names.map(escapeRegExp).join("|")}))`, "g");

  return message.body.split(regex).map((part, index) =>
    index % 2 === 1 ? (
      <span
        key={index}
        className={`rounded px-1 font-semibold ${
          mine
            ? "bg-white/20 text-white"
            : "bg-blue-100 text-[#00338d] dark:bg-blue-900/40 dark:text-blue-300"
        }`}
      >
        {part}
      </span>
    ) : (
      part
    ),
  );
}

/* -------------------------------------------------------------------------- */
/*                               Small components                             */
/* -------------------------------------------------------------------------- */

function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" }) {
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "?";

  const colors = [
    "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
    "bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300",
    "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300",
    "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300",
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
    "bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300",
  ];
  const hash = name.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);

  return (
    <div
      className={`inline-flex shrink-0 select-none items-center justify-center rounded-full font-bold ${
        size === "sm" ? "h-6 w-6 text-[9px]" : "h-8 w-8 text-xs"
      } ${colors[hash % colors.length]}`}
    >
      {initials}
    </div>
  );
}

function DetailItem({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
        {label}
      </dt>
      <dd className="mt-1 text-sm font-medium text-slate-800 dark:text-slate-100">
        {children}
      </dd>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                               Message component                            */
/* -------------------------------------------------------------------------- */

type MessageItemProps = {
  message: DiscussionMessage;
  showHeader: boolean;
  highlighted: boolean;
  locked: boolean;
  editing: boolean;
  editText: string;
  savingEdit: boolean;
  pickerOpen: boolean;
  onReply: () => void;
  onToggleReaction: (emoji: string) => void;
  onTogglePicker: () => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onChangeEdit: (value: string) => void;
  onSaveEdit: () => void;
  onDelete: () => void;
  onOpenImage: (attachment: DiscussionAttachment) => void;
  onJumpTo: (id: number) => void;
  onImageLoad: () => void;
};

function MessageItem({
  message,
  showHeader,
  highlighted,
  locked,
  editing,
  editText,
  savingEdit,
  pickerOpen,
  onReply,
  onToggleReaction,
  onTogglePicker,
  onStartEdit,
  onCancelEdit,
  onChangeEdit,
  onSaveEdit,
  onDelete,
  onOpenImage,
  onJumpTo,
  onImageLoad,
}: MessageItemProps) {
  const mine = message.is_mine;
  const deleted = message.is_deleted;
  const authorName = message.author?.name ?? "Deleted user";

  const images = message.attachments.filter((a) => a.is_image);
  const files = message.attachments.filter((a) => !a.is_image);

  const canAct = !deleted && !editing;

  return (
    <div
      id={`msg-${message.id}`}
      className={`group flex gap-2.5 ${mine ? "flex-row-reverse" : ""} ${
        showHeader ? "mt-4" : "mt-1"
      }`}
    >
      {!mine && (
        <div className="w-8 shrink-0">
          {showHeader && <Avatar name={authorName} />}
        </div>
      )}

      <div
        className={`flex min-w-0 max-w-[88%] flex-col sm:max-w-[75%] ${
          mine ? "items-end" : "items-start"
        }`}
      >
        {showHeader && !mine && (
          <span className="mb-1 ml-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {authorName}
          </span>
        )}

        <div className="relative">
          {/* Bubble */}
          <div
            className={`rounded-2xl px-3.5 py-2 text-sm shadow-sm transition-shadow ${
              mine
                ? "rounded-br-md bg-[#00338d] text-white"
                : "rounded-bl-md border border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            } ${highlighted ? "ring-2 ring-amber-400" : ""}`}
          >
            {/* Quoted parent */}
            {message.parent && !deleted && (
              <button
                type="button"
                onClick={() => onJumpTo(message.parent!.id)}
                className={`mb-2 block w-full rounded-lg border-l-4 px-2.5 py-1.5 text-left text-xs ${
                  mine
                    ? "border-white/60 bg-white/10"
                    : "border-[#00338d] bg-slate-50 dark:bg-slate-900"
                }`}
              >
                <span className="font-semibold">
                  {message.parent.author?.name ?? "Deleted user"}
                </span>
                <span className="block truncate opacity-80">
                  {message.parent.is_deleted
                    ? "Deleted message"
                    : message.parent.snippet ||
                      (message.parent.has_attachments ? "📎 Attachment" : "")}
                </span>
              </button>
            )}

            {/* Body */}
            {deleted ? (
              <span className="flex items-center gap-1.5 italic opacity-70">
                <Ban className="h-3.5 w-3.5" />
                This message was deleted
              </span>
            ) : editing ? (
              <div className="min-w-[220px] space-y-2">
                <textarea
                  autoFocus
                  rows={3}
                  value={editText}
                  onChange={(e) => onChangeEdit(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") onCancelEdit();
                    if (e.key === "Enter" && (e.metaKey || e.ctrlKey))
                      onSaveEdit();
                  }}
                  className="w-full resize-none rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={onCancelEdit}
                    className="rounded-md bg-white/15 px-2.5 py-1 text-xs font-semibold hover:bg-white/25"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={onSaveEdit}
                    disabled={savingEdit}
                    className="rounded-md bg-white px-2.5 py-1 text-xs font-semibold text-[#00338d] hover:bg-blue-50 disabled:opacity-60"
                  >
                    {savingEdit ? "Saving…" : "Save"}
                  </button>
                </div>
              </div>
            ) : (
              message.body && (
                <p className="whitespace-pre-wrap break-words leading-relaxed">
                  {renderBody(message, mine)}
                </p>
              )
            )}

            {/* Image attachments */}
            {!deleted && images.length > 0 && (
              <div
                className={`mt-2 grid gap-1.5 ${
                  images.length === 1 ? "grid-cols-1" : "grid-cols-2"
                }`}
              >
                {images.map((image) => (
                  <button
                    key={image.id}
                    type="button"
                    onClick={() => onOpenImage(image)}
                    className="overflow-hidden rounded-lg bg-black/5"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={formatAttachmentUrl(image.url)}
                      alt={image.name}
                      loading="lazy"
                      onLoad={onImageLoad}
                      style={
                        image.width && image.height
                          ? { aspectRatio: `${image.width} / ${image.height}` }
                          : undefined
                      }
                      className={`w-full object-cover ${
                        images.length === 1 ? "max-h-72" : "max-h-40"
                      }`}
                    />
                  </button>
                ))}
              </div>
            )}

            {/* File attachments */}
            {!deleted && files.length > 0 && (
              <div className="mt-2 space-y-1.5">
                {files.map((file) => (
                  <a
                    key={file.id}
                    href={formatAttachmentUrl(file.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 transition-colors ${
                      mine
                        ? "border-white/20 bg-white/10 hover:bg-white/20"
                        : "border-slate-200 bg-slate-50 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-950"
                    }`}
                  >
                    <FileText className="h-5 w-5 shrink-0" />
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-semibold">
                        {file.name}
                      </span>
                      <span className="block text-[10px] opacity-70">
                        {formatBytes(file.size)}
                      </span>
                    </span>
                  </a>
                ))}
              </div>
            )}

            {/* Footer */}
            <div
              className={`mt-1 flex items-center justify-end gap-1.5 text-[10px] ${
                mine ? "text-blue-100/80" : "text-slate-400"
              }`}
            >
              {message.is_edited && <span>edited</span>}
              <span>{formatTime(message.created_at)}</span>
            </div>
          </div>

          {/* Hover actions */}
          {canAct && !locked && (
            <div
              className={`absolute -top-4 z-10 flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white p-0.5 opacity-0 shadow-md transition-opacity focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100 dark:border-slate-700 dark:bg-slate-800 ${
                mine ? "right-2" : "left-2"
              }`}
            >
              <span data-emoji-picker className="relative">
                <button
                  type="button"
                  onClick={onTogglePicker}
                  title="React"
                  className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
                >
                  <Smile className="h-3.5 w-3.5" />
                </button>

                {pickerOpen && (
                  <div
                    className={`absolute top-full mt-1 flex gap-1 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-800 ${
                      mine ? "right-0" : "left-0"
                    }`}
                  >
                    {REACTION_CHOICES.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => onToggleReaction(emoji)}
                        className="rounded-md px-1.5 py-1 text-base transition-transform hover:scale-125 hover:bg-slate-100 dark:hover:bg-slate-700"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                )}
              </span>

              <button
                type="button"
                onClick={onReply}
                title="Reply"
                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                <Reply className="h-3.5 w-3.5" />
              </button>

              {message.can_edit && (
                <button
                  type="button"
                  onClick={onStartEdit}
                  title="Edit"
                  className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              )}

              {message.can_delete && (
                <button
                  type="button"
                  onClick={onDelete}
                  title="Delete"
                  className="rounded-md p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Reactions */}
        {!deleted && message.reactions.length > 0 && (
          <div
            className={`mt-1 flex flex-wrap gap-1 ${mine ? "justify-end" : ""}`}
          >
            {message.reactions.map((reaction) => (
              <button
                key={reaction.emoji}
                type="button"
                disabled={locked}
                onClick={() => onToggleReaction(reaction.emoji)}
                title={reaction.users.map((u) => u.name).join(", ")}
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs transition-colors ${
                  reaction.reacted_by_me
                    ? "border-[#00338d]/40 bg-blue-50 text-[#00338d] dark:border-blue-400/40 dark:bg-blue-900/30 dark:text-blue-300"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                <span>{reaction.emoji}</span>
                <span className="font-semibold">{reaction.count}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                 Discussion                                 */
/* -------------------------------------------------------------------------- */

function TaskDiscussion({
  taskId,
  locked,
  onToast,
}: {
  taskId: string;
  locked: boolean;
  onToast: (toast: ToastState) => void;
}) {
  const base = `tasks/${taskId}/discussion/messages/`;

  const [messages, setMessages] = useState<DiscussionMessage[]>([]);
  const safeMessages = Array.isArray(messages) ? messages : [];
  const [hasMoreBefore, setHasMoreBefore] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [newBelow, setNewBelow] = useState(0);
  const [highlightId, setHighlightId] = useState<number | null>(null);

  // Composer
  const [draft, setDraft] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<(string | null)[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [replyTo, setReplyTo] = useState<DiscussionMessage | null>(null);

  // Mentions
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionResults, setMentionResults] = useState<DiscussionUser[]>([]);
  const [mentionIndex, setMentionIndex] = useState(0);
  const [mentionMap, setMentionMap] = useState<Record<number, string>>({});

  // Per-message UI
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editText, setEditText] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [pickerFor, setPickerFor] = useState<number | null>(null);
  const [lightbox, setLightbox] = useState<DiscussionAttachment | null>(null);

  const listRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const sinceRef = useRef<string | null>(null);
  const stickRef = useRef(true);
  const prevHeightRef = useRef<number | null>(null);
  const maxIdRef = useRef(0);

  /* ------------------------------- Data loading ------------------------------ */

  const markRead = useCallback(() => {
    void callBackend(`${base}read/`, "POST", new FormData());
  }, [base]);

  const loadInitial = useCallback(async () => {
    setInitialLoading(true);
    setLoadError(null);

    try {
      const response = await callBackend(`${base}?limit=${PAGE_SIZE}`);
      const result = response?.data as any;

      if (result?.status !== true) {
        setMessages([]);
        setLoadError(extractError(result));
        return;
      }

      // callBackend already returns the backend response under result.data.

      const payload = result.data?.data;

      if (!payload || !Array.isArray(payload.results)) {
        setMessages([]);
        setLoadError("Invalid discussion response from the server.");
        return;
      }

      stickRef.current = true;
      setMessages(payload.results);
      setHasMoreBefore(payload.has_more_before ?? false);
      sinceRef.current = payload.server_time ?? null;
      markRead();
    } catch (error) {
      setMessages([]);
      setLoadError(extractError(error, "Unable to load discussion messages."));
    } finally {
      setInitialLoading(false);
    }
  }, [base, markRead]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  useEffect(() => {
    maxIdRef.current = safeMessages.reduce(
      (max, message) => Math.max(max, message.id),
      0,
    );
  }, [safeMessages]);

  async function loadOlder() {
    const currentMessages = Array.isArray(messages) ? messages : [];
    const first = currentMessages[0];

    if (!first || loadingOlder) return;

    setLoadingOlder(true);
    prevHeightRef.current = listRef.current?.scrollHeight ?? null;

    try {
      const response = await callBackend(
        `${base}?before_id=${first.id}&limit=${PAGE_SIZE}`,
      );
      const result = response?.data as any;

      if (result?.status !== true) {
        prevHeightRef.current = null;
        onToast({
          type: "error",
          message: extractError(result),
        });
        return;
      }

      const payload = result.data?.data;

      if (!payload || !Array.isArray(payload.results)) {
        prevHeightRef.current = null;
        onToast({
          type: "error",
          message: "Invalid discussion response from the server.",
        });
        return;
      }

      setMessages((current) => mergeMessages(current, payload.results));
      setHasMoreBefore(payload.has_more_before ?? false);
    } catch (error) {
      prevHeightRef.current = null;
      onToast({
        type: "error",
        message: extractError(error, "Unable to load earlier messages."),
      });
    } finally {
      setLoadingOlder(false);
    }
  }

  // Poll for new + changed messages (edits, deletes, reactions).
  const poll = useCallback(async () => {
    const since = sinceRef.current;

    if (!since || document.hidden) return;

    try {
      const response = await callBackend(
        `${base}?since=${encodeURIComponent(since)}`,
      );
      const result = response?.data as any;

      if (result?.status !== true) return;

      const payload = result.data?.data;

      if (!payload || !Array.isArray(payload.results)) return;

      sinceRef.current = payload.server_time ?? since;

      const incoming = payload.results;

      if (incoming.length === 0) return;

      const fresh = incoming.filter(
        (message: any) =>
          message &&
          typeof message.id === "number" &&
          message.id > maxIdRef.current &&
          !message.is_mine,
      );

      if (fresh.length > 0) {
        if (stickRef.current) {
          markRead();
        } else {
          setNewBelow((count) => count + fresh.length);
        }
      }

      setMessages((current) => mergeMessages(current, incoming));
    } catch {
      // Polling errors should not interrupt the discussion UI.
    }
  }, [base, markRead]);

  useEffect(() => {
    const id = window.setInterval(() => void poll(), POLL_INTERVAL_MS);
    const onVisible = () => {
      if (!document.hidden) void poll();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [poll]);

  /* --------------------------------- Scrolling ------------------------------- */

  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;

    if (prevHeightRef.current !== null) {
      // Older messages were prepended: keep the reader's position.
      el.scrollTop = el.scrollHeight - prevHeightRef.current;
      prevHeightRef.current = null;
      return;
    }
    if (stickRef.current) el.scrollTop = el.scrollHeight;
  }, [messages, initialLoading]);

  function scrollToBottom(smooth = false) {
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" });
    stickRef.current = true;
    if (newBelow > 0) {
      setNewBelow(0);
      markRead();
    }
  }

  function handleScroll() {
    const el = listRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    stickRef.current = nearBottom;
    if (nearBottom && newBelow > 0) {
      setNewBelow(0);
      markRead();
    }
  }

  function handleImageLoad() {
    const el = listRef.current;
    if (el && stickRef.current) el.scrollTop = el.scrollHeight;
  }

  function jumpTo(id: number) {
    const el = document.getElementById(`msg-${id}`);
    if (!el) {
      onToast({
        type: "info",
        message:
          "That message isn't loaded. Scroll up to load earlier messages.",
      });
      return;
    }
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlightId(id);
    window.setTimeout(() => setHighlightId(null), 1600);
  }

  /* ----------------------------- Global listeners ---------------------------- */

  useEffect(() => {
    if (pickerFor === null) return;
    const handler = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest("[data-emoji-picker]")) {
        setPickerFor(null);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [pickerFor]);

  useEffect(() => {
    if (!lightbox) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightbox(null);
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [lightbox]);

  /* ------------------------------ File handling ------------------------------ */

  useEffect(() => {
    const urls = files.map((f) =>
      f.type.startsWith("image/") ? URL.createObjectURL(f) : null,
    );
    setPreviews(urls);
    return () => urls.forEach((u) => u && URL.revokeObjectURL(u));
  }, [files]);

  function addFiles(incoming: File[]) {
    if (incoming.length === 0) return;

    const accepted: File[] = [];
    let error: string | null = null;

    for (const file of incoming) {
      if (files.length + accepted.length >= MAX_FILES) {
        error = `You can attach up to ${MAX_FILES} files per message.`;
        break;
      }
      const result = validateAttachmentFile(file);
      if (!result.valid) {
        error = result.error || "Invalid file.";
        continue;
      }
      accepted.push(file);
    }

    setFileError(error);
    if (accepted.length > 0) setFiles((cur) => [...cur, ...accepted]);
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    addFiles(Array.from(e.target.files ?? []));
    e.target.value = "";
  }

  function handlePaste(e: React.ClipboardEvent<HTMLTextAreaElement>) {
    const pasted = Array.from(e.clipboardData.files).filter((f) =>
      f.type.startsWith("image/"),
    );
    if (pasted.length > 0) {
      e.preventDefault();
      addFiles(pasted);
    }
  }

  /* -------------------------------- Mentions --------------------------------- */

  useEffect(() => {
    if (mentionQuery === null) return;
    let cancelled = false;

    const timer = window.setTimeout(
      async () => {
        const path = mentionQuery
          ? `${base}participants/?q=${encodeURIComponent(mentionQuery)}`
          : `${base}participants/`;

        const response = await callBackend(path);
        const result = response?.data as any;

        if (!cancelled && result?.status === true) {
          const data = result.data?.data as
            | DiscussionUser[]
            | { results?: DiscussionUser[] };

          const users = Array.isArray(data)
            ? data
            : data && typeof data === "object" && Array.isArray(data.results)
              ? data.results
              : [];

          setMentionResults(users.slice(0, 6));
          setMentionIndex(0);
        }
      },
      mentionQuery ? 200 : 0,
    );

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [mentionQuery, base]);

  function pickMention(person: DiscussionUser) {
    const el = textareaRef.current;
    const caret = el?.selectionStart ?? draft.length;
    const match = detectMention(draft, caret);
    if (!match) return;

    const insert = `@${person.name} `;
    setDraft(draft.slice(0, match.start) + insert + draft.slice(caret));
    setMentionMap((cur) => ({ ...cur, [person.id]: person.name }));
    setMentionQuery(null);
    setMentionResults([]);

    requestAnimationFrame(() => {
      el?.focus();
      const pos = match.start + insert.length;
      el?.setSelectionRange(pos, pos);
    });
  }

  /* -------------------------------- Composer --------------------------------- */

  function resizeTextarea(el: HTMLTextAreaElement | null) {
    if (!el) return;
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }

  function handleDraftChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    const value = e.target.value;
    setDraft(value);
    resizeTextarea(e.target);

    const match = detectMention(value, e.target.selectionStart ?? value.length);
    setMentionQuery(match ? match.query : null);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (mentionQuery !== null && mentionResults.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setMentionIndex((i) => (i + 1) % mentionResults.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setMentionIndex(
          (i) => (i - 1 + mentionResults.length) % mentionResults.length,
        );
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        pickMention(mentionResults[mentionIndex]);
        return;
      }
      if (e.key === "Escape") {
        setMentionQuery(null);
        return;
      }
    }

    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void send();
    }
  }

  async function send() {
    const text = draft.trim();
    if ((!text && files.length === 0) || sending || locked) return;

    setSending(true);

    const form = new FormData();
    form.append("body", text);
    if (replyTo) form.append("parent", String(replyTo.id));

    Object.entries(mentionMap)
      .filter(([, name]) => text.includes(`@${name}`))
      .forEach(([id]) => form.append("mention_ids", id));

    files.forEach((file) => form.append("attachments", file));

    try {
      const response = await callBackend(base, "POST", form);
      const result = response?.data as any;

      if (result?.status !== true) {
        onToast({
          type: "error",
          message: extractError(result, "Unable to send message."),
        });
        return;
      }

      const message = result.data?.data as DiscussionMessage;

      if (!message || typeof message.id !== "number") {
        onToast({
          type: "error",
          message: "The server returned an invalid message response.",
        });
        return;
      }

      stickRef.current = true;
      setMessages((current) => mergeMessages(current, [message]));
      setDraft("");
      setFiles([]);
      setFileError(null);
      setReplyTo(null);
      setMentionMap({});
      setMentionQuery(null);

      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
      }

      markRead();
    } catch (error) {
      onToast({
        type: "error",
        message: extractError(error, "Unable to send message."),
      });
    } finally {
      setSending(false);
    }
  }

  /* ----------------------------- Message actions ----------------------------- */

  function upsert(message: DiscussionMessage) {
    if (!message || typeof message.id !== "number") return;

    setMessages((current) => mergeMessages(current, [message]));
  }

  async function toggleReaction(messageId: number, emoji: string) {
    setPickerFor(null);

    const form = new FormData();
    form.append("emoji", emoji);

    try {
      const response = await callBackend(
        `${base}${messageId}/react/`,
        "POST",
        form,
      );
      const result = response?.data as any;

      if (result?.status === true) {
        const data = result.data?.data as {
          added: boolean;
          message: DiscussionMessage;
        };

        if (data?.message) upsert(data.message);
      } else {
        onToast({ type: "error", message: extractError(result) });
      }
    } catch (error) {
      onToast({
        type: "error",
        message: extractError(error),
      });
    }
  }

  function startEdit(message: DiscussionMessage) {
    setEditingId(message.id);
    setEditText(message.body);
  }

  async function saveEdit() {
    if (editingId === null) return;

    setSavingEdit(true);

    try {
      const form = new FormData();
      form.append("body", editText.trim());

      const response = await callBackend(`${base}${editingId}/`, "PATCH", form);
      const result = response?.data;

      if (result?.status === true) {
        upsert(result.data as DiscussionMessage);
        setEditingId(null);
      } else {
        onToast({ type: "error", message: extractError(result) });
      }
    } catch (error) {
      onToast({
        type: "error",
        message: extractError(error),
      });
    } finally {
      setSavingEdit(false);
    }
  }

  async function removeMessage(messageId: number) {
    if (!window.confirm("Delete this message? This can't be undone.")) return;

    try {
      const response = await callBackend(`${base}${messageId}/`, "DELETE");
      const result = response?.data;

      if (result?.status === true) {
        upsert(result.data as DiscussionMessage);

        if (replyTo?.id === messageId) {
          setReplyTo(null);
        }
      } else {
        onToast({ type: "error", message: extractError(result) });
      }
    } catch (error) {
      onToast({
        type: "error",
        message: extractError(error),
      });
    }
  }

  /* ---------------------------------- Render --------------------------------- */

  const canSend = (draft.trim().length > 0 || files.length > 0) && !sending;

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-[#00338d] dark:bg-blue-900/30 dark:text-blue-300">
            <MessageSquare className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-800 dark:text-white">
              Discussion
            </h2>
            <p className="text-xs text-slate-400">
              Visible to everyone with access to this task
            </p>
          </div>
        </div>

        {!initialLoading && safeMessages.length > 0 && (
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-300">
            {safeMessages.length}
            {hasMoreBefore ? "+" : ""} messages
          </span>
        )}
      </div>

      {/* Messages */}
      <div className="relative">
        <div
          ref={listRef}
          onScroll={handleScroll}
          className="h-[60vh] max-h-[640px] min-h-[360px] overflow-y-auto bg-slate-50/70 px-4 pb-4 pt-2 dark:bg-slate-950/40 sm:px-6"
        >
          {initialLoading ? (
            <div className="space-y-4 pt-6">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className={`flex gap-2.5 ${i % 2 ? "flex-row-reverse" : ""}`}
                >
                  <div className="h-8 w-8 animate-pulse rounded-full bg-slate-200 dark:bg-slate-800" />
                  <div className="h-14 w-56 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
                </div>
              ))}
            </div>
          ) : loadError ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
              <p className="text-sm text-red-500">{loadError}</p>
              <button
                type="button"
                onClick={() => void loadInitial()}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-white dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Try again
              </button>
            </div>
          ) : safeMessages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-sm dark:bg-slate-800">
                <MessageSquare className="h-5 w-5 text-slate-400" />
              </div>
              <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-200">
                No messages yet
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Start the conversation. Use @ to mention a teammate.
              </p>
            </div>
          ) : (
            <>
              {hasMoreBefore && (
                <div className="flex justify-center pt-3">
                  <button
                    type="button"
                    onClick={() => void loadOlder()}
                    disabled={loadingOlder}
                    className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  >
                    {loadingOlder ? "Loading…" : "Load earlier messages"}
                  </button>
                </div>
              )}

              {safeMessages.map((message, index) => {
                const prev = safeMessages[index - 1];
                const newDay =
                  !prev ||
                  new Date(prev.created_at).toDateString() !==
                    new Date(message.created_at).toDateString();

                const showHeader =
                  newDay ||
                  prev.author?.id !== message.author?.id ||
                  !!message.parent ||
                  new Date(message.created_at).getTime() -
                    new Date(prev.created_at).getTime() >
                    GROUP_GAP_MS;

                return (
                  <div key={message.id}>
                    {newDay && (
                      <div className="sticky top-0 z-[5] my-3 flex justify-center">
                        <span className="rounded-full border border-slate-200 bg-white/90 px-3 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 shadow-sm backdrop-blur dark:border-slate-700 dark:bg-slate-800/90">
                          {dayLabel(message.created_at)}
                        </span>
                      </div>
                    )}

                    <MessageItem
                      message={message}
                      showHeader={showHeader}
                      highlighted={highlightId === message.id}
                      locked={locked}
                      editing={editingId === message.id}
                      editText={editText}
                      savingEdit={savingEdit}
                      pickerOpen={pickerFor === message.id}
                      onReply={() => {
                        setReplyTo(message);
                        textareaRef.current?.focus();
                      }}
                      onToggleReaction={(emoji) =>
                        void toggleReaction(message.id, emoji)
                      }
                      onTogglePicker={() =>
                        setPickerFor((cur) =>
                          cur === message.id ? null : message.id,
                        )
                      }
                      onStartEdit={() => startEdit(message)}
                      onCancelEdit={() => setEditingId(null)}
                      onChangeEdit={setEditText}
                      onSaveEdit={() => void saveEdit()}
                      onDelete={() => void removeMessage(message.id)}
                      onOpenImage={setLightbox}
                      onJumpTo={jumpTo}
                      onImageLoad={handleImageLoad}
                    />
                  </div>
                );
              })}
            </>
          )}
        </div>

        {newBelow > 0 && (
          <button
            type="button"
            onClick={() => scrollToBottom(true)}
            className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-[#00338d] px-3.5 py-1.5 text-xs font-semibold text-white shadow-lg hover:bg-[#002266]"
          >
            <ArrowDown className="h-3.5 w-3.5" />
            {newBelow} new message{newBelow > 1 ? "s" : ""}
          </button>
        )}
      </div>

      {/* Composer */}
      <div className="border-t border-slate-100 p-4 dark:border-slate-800">
        {locked ? (
          <div className="flex items-center justify-center gap-2 rounded-lg bg-slate-50 py-3 text-xs font-medium text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
            <Lock className="h-3.5 w-3.5" />
            This discussion is locked because the task was cancelled.
          </div>
        ) : (
          <div className="relative">
            {/* Mention picker */}
            {mentionQuery !== null && mentionResults.length > 0 && (
              <div className="absolute bottom-full left-0 z-20 mb-2 w-72 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-800">
                {mentionResults.map((person, i) => (
                  <button
                    key={person.id}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      pickMention(person);
                    }}
                    className={`flex w-full items-center gap-2.5 px-3 py-2 text-left ${
                      i === mentionIndex
                        ? "bg-blue-50 dark:bg-slate-700"
                        : "hover:bg-slate-50 dark:hover:bg-slate-700/60"
                    }`}
                  >
                    <Avatar name={person.name} size="sm" />
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                        {person.name}
                      </span>
                      <span className="block truncate text-[10px] text-slate-400">
                        @{person.username}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            )}

            <div className="rounded-xl border border-slate-300 bg-white transition-shadow focus-within:border-[#00338d] focus-within:ring-2 focus-within:ring-[#00338d]/20 dark:border-slate-700 dark:bg-slate-950">
              {/* Reply preview */}
              {replyTo && (
                <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-3 py-2 dark:border-slate-800">
                  <div className="min-w-0 border-l-4 border-[#00338d] pl-2.5">
                    <p className="text-[11px] font-semibold text-[#00338d] dark:text-blue-300">
                      Replying to {replyTo.author?.name ?? "Deleted user"}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {replyTo.body ||
                        (replyTo.attachments.length > 0 ? "📎 Attachment" : "")}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReplyTo(null)}
                    className="rounded-md p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                    aria-label="Cancel reply"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* Attachment previews */}
              {files.length > 0 && (
                <div className="flex flex-wrap gap-2 border-b border-slate-100 px-3 py-2.5 dark:border-slate-800">
                  {files.map((file, i) => (
                    <div
                      key={`${file.name}-${i}`}
                      className="group/file relative flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-1.5 pr-3 dark:border-slate-700 dark:bg-slate-900"
                    >
                      {previews[i] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={previews[i]!}
                          alt={file.name}
                          className="h-9 w-9 rounded-md object-cover"
                        />
                      ) : (
                        <div className="flex h-9 w-9 items-center justify-center rounded-md bg-slate-200 text-slate-500 dark:bg-slate-800">
                          <FileText className="h-4 w-4" />
                        </div>
                      )}
                      <span className="min-w-0 max-w-[140px]">
                        <span className="block truncate text-xs font-semibold text-slate-700 dark:text-slate-200">
                          {file.name}
                        </span>
                        <span className="block text-[10px] text-slate-400">
                          {formatBytes(file.size)}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setFiles((cur) => cur.filter((_, idx) => idx !== i))
                        }
                        className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-slate-600 text-white shadow hover:bg-red-500"
                        aria-label={`Remove ${file.name}`}
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <textarea
                ref={textareaRef}
                rows={1}
                value={draft}
                onChange={handleDraftChange}
                onKeyDown={handleKeyDown}
                onPaste={handlePaste}
                placeholder="Write a message…  Use @ to mention someone"
                className="block max-h-[140px] w-full resize-none bg-transparent px-3.5 py-3 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
              />

              <div className="flex items-center justify-between px-2.5 pb-2.5">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <Paperclip className="h-4 w-4" />
                    Attach
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    hidden
                    accept=".jpg,.jpeg,.png,.webp,.pdf,.xls,.xlsx,.csv"
                    onChange={handleFileSelect}
                  />
                  <span className="ml-2 hidden text-[10px] text-slate-400 sm:inline">
                    Enter to send · Shift+Enter for a new line
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => void send()}
                  disabled={!canSend}
                  className="flex items-center gap-1.5 rounded-lg bg-[#00338d] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#002266] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  {sending ? "Sending…" : "Send"}
                </button>
              </div>
            </div>

            {fileError && (
              <p className="mt-2 text-xs font-medium text-red-500">
                ⚠️ {fileError}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Image lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setLightbox(null)}
        >
          <button
            type="button"
            onClick={() => setLightbox(null)}
            className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
            aria-label="Close preview"
          >
            <X className="h-5 w-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={formatAttachmentUrl(lightbox.url)}
            alt={lightbox.name}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] max-w-[92vw] rounded-lg object-contain shadow-2xl"
          />
        </div>
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*                                    Page                                    */
/* -------------------------------------------------------------------------- */

export default function TaskDetailPage() {
  const params = useParams<{ taskId: string }>();

  const taskId = Array.isArray(params.taskId)
    ? params.taskId[0]
    : params.taskId;

  const [loading, setLoading] = useState(true);
  const [task, setTask] = useState<Task | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadTask() {
      try {
        const response = await callBackend(`tasks/${taskId}/`);
        if (!cancelled && response.data.status) {
          setTask(mapTask(response.data.data as BackendTask));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadTask();
    return () => {
      cancelled = true;
    };
  }, [taskId]);

  if (loading) {
    return (
      <div className="p-6">
        <LoadingOverlay />
      </div>
    );
  }

  if (!task) {
    return <div className="p-6 text-red-600">Task not found</div>;
  }

  const delayedDays = (() => {
    if (!task.plannedCompletionDate) return 0;

    const plannedDate = new Date(task.plannedCompletionDate);
    const comparisonDate =
      (task.status === "CLOSED" || task.status === "COMPLETED") &&
      task.closureDate
        ? new Date(task.closureDate)
        : new Date();

    const diffDays = Math.floor(
      (comparisonDate.getTime() - plannedDate.getTime()) /
        (1000 * 60 * 60 * 24),
    );
    return Math.max(diffDays, 0);
  })();

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Tasks", href: "/tasks" },
          { label: task.title },
        ]}
      />

      {/* Title */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-800 dark:text-white">
            {task.title}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {task.project_name || "No project"}
          </p>
        </div>
        <Badge variant="status" value={task.status} />
      </div>

      {/* Task details */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-5 text-base font-semibold text-slate-800 dark:text-white">
          Task Information
        </h2>

        <dl className="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
          <DetailItem label="Priority">{task.priority}</DetailItem>
          <DetailItem label="Category">
            {formatTaskCategory(task.category)}
          </DetailItem>
          <DetailItem label="Project">{task.project_name || "-"}</DetailItem>

          <DetailItem label="Start Date">
            {formatDate(task.startDate)}
          </DetailItem>
          <DetailItem label="Planned Completion">
            {formatDate(task.plannedCompletionDate)}
          </DetailItem>
          <DetailItem label="Closure Date">
            {formatDate(task.closureDate)}
          </DetailItem>

          <DetailItem label="Delayed Days">
            <span
              className={
                delayedDays > 0
                  ? "font-bold text-red-600 dark:text-red-400"
                  : ""
              }
            >
              {task.status === "CANCELLED" || task.status === "ON_HOLD"
                ? "-"
                : delayedDays}
            </span>
          </DetailItem>
          <DetailItem label="Assignees">
            {task.assigneeNames?.length ? task.assigneeNames.join(", ") : "-"}
          </DetailItem>
          <DetailItem label="Reviewers">
            {task.reviewerNames?.length ? task.reviewerNames.join(", ") : "-"}
          </DetailItem>
          <DetailItem label="Observers">
            {task.delegatedToNames?.length
              ? task.delegatedToNames.join(", ")
              : "-"}
          </DetailItem>
          <DetailItem label="Project Managers">
            {task.projectManagersNames?.length
              ? task.projectManagersNames.join(", ")
              : "-"}
          </DetailItem>
        </dl>

        <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Description
            </p>
            <div className="mt-1.5 whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
              {task.description || "No description provided."}
            </div>
          </div>

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Remarks
            </p>
            <div className="mt-1.5 whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
              {task.remarks || "-"}
            </div>
          </div>
        </div>
      </section>

      {/* Discussion */}
      <TaskDiscussion
        taskId={taskId}
        locked={task.status === "CANCELLED"}
        onToast={setToast}
      />

      {toast && (
        <Toast
          type={toast.type}
          message={toast.message}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  );
}
