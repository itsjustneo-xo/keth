import type { AppUser, Project, Task, TaskComment } from "@/lib/types";
import { ROUTES } from "@/lib/paths";
import { callBackend } from "@/lib/helpers";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") ||
  "http://localhost:8000/api";

export interface ApiError {
  message: string;
  status: number;
}

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  // Check localStorage first (Remembered), then sessionStorage (Temporary tab)
  return (
    window.localStorage.getItem("access_token") ||
    window.sessionStorage.getItem("access_token")
  );
}

export function getTokenExpiry(token: string | null): number | null {
  if (!token) return null;
  try {
    // 1. Replace Base64URL characters (- and _) with standard Base64 (+ and /)
    const base64Url = token.split(".")[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");

    // 2. Decode and parse
    const decodedJson = atob(base64);
    const payload = JSON.parse(decodedJson);
    return payload.exp ? payload.exp * 1000 : null;
  } catch (error) {
    console.error("Failed to decode JWT expiry:", error);
    return null;
  }
}

export async function refreshUserSession(): Promise<boolean> {
  if (typeof window === "undefined") return false;

  // Find where the refresh token is stored (localStorage if Remember Me was checked, else sessionStorage)
  const isLocalStorage = Boolean(window.localStorage.getItem("refresh_token"));
  const storage = isLocalStorage ? window.localStorage : window.sessionStorage;
  const refreshToken =
    window.localStorage.getItem("refresh_token") ||
    window.sessionStorage.getItem("refresh_token");

  if (!refreshToken) return false;

  try {
    const res = await callBackend(
      "auth/token/refresh/",
      "POST",
      { refresh: refreshToken },
      false, // Do not attach expired access token header
    );

    const raw = res as any;
    const newAccessToken = raw?.data?.access || raw?.data?.data?.access;
    const newRefreshToken =
      raw?.data?.refresh || raw?.data?.data?.refresh || refreshToken;

    if (newAccessToken) {
      storage.setItem("access_token", newAccessToken);
      storage.setItem("refresh_token", newRefreshToken);
      document.cookie = `auth_token=${newAccessToken}; path=/; samesite=lax; max-age=${60 * 60 * 24 * 7}`;
      return true;
    }
    return false;
  } catch (error) {
    console.error("Failed to refresh session token:", error);
    return false;
  }
}

export function clearTokens(): void {
  if (typeof window === "undefined") return;
  const keys = [
    "access_token",
    "refresh_token",
    "id",
    "first_name",
    "last_name",
    "email",
  ];
  keys.forEach((key) => {
    window.localStorage.removeItem(key);
    window.sessionStorage.removeItem(key);
  });
}

export function clearAuth(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem("access_token");
  window.localStorage.removeItem("refresh_token");
  window.localStorage.removeItem("first_name");
  window.localStorage.removeItem("last_name");
  window.localStorage.removeItem("email");
  window.localStorage.removeItem("id");
  // Clear the auth cookie so Next.js middleware won't grant access on next request
  document.cookie = "auth_token=; path=/; max-age=0; samesite=lax";
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  authenticated?: boolean;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const method = options.method ?? "GET";
  const authenticated = options.authenticated ?? true;
  const isFormData = options.body instanceof FormData;

  // Fix: Ensure trailing slash to prevent Django 301 redirects dropping POST data
  let formattedPath = path;
  if (path.includes("?")) {
    const [basePath, queryString] = path.split("?");
    formattedPath = basePath.endsWith("/")
      ? path
      : `${basePath}/?${queryString}`;
  } else {
    formattedPath = path.endsWith("/") ? path : `${path}/`;
  }

  const headers: Record<string, string> = {};

  if (!isFormData) {
    headers["Content-Type"] = "application/json";
  }

  let token = authenticated ? getAccessToken() : null;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const doFetch = async (authToken?: string | null) => {
    const activeHeaders = { ...headers };
    if (authToken) {
      activeHeaders.Authorization = `Bearer ${authToken}`;
    }

    return fetch(`${API_BASE_URL}${formattedPath}`, {
      method,
      headers: activeHeaders,
      body:
        options.body !== undefined && method !== "GET"
          ? isFormData
            ? (options.body as FormData)
            : JSON.stringify(options.body)
          : undefined,
    });
  };
  let res = await doFetch(token);

  // Fix: Actually trigger refreshAccessToken on 401
  if (res.status === 401 && authenticated) {
    clearAuth();
    if (typeof window !== "undefined") {
      sessionStorage.setItem("redirect-after-login", window.location.pathname);
      //window.location.href = '/keth/login';
      window.location.href = ROUTES.LOGIN;
    }
    throw {
      message: "Session expired. Please login again.",
      status: 401,
    } as ApiError;
  }

  const text = await res.text();
  const payload = text ? JSON.parse(text) : {};

  if (!res.ok) {
    const message =
      payload?.detail ||
      payload?.error ||
      payload?.message ||
      JSON.stringify(payload) ||
      "Request failed";

    throw {
      message,
      status: res.status,
    } as ApiError;
  }

  return payload as T;
}

export interface BackendUser {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  full_name: string;
  email: string;
  role: "SUPER_ADMIN" | "PROJECT_MANAGER" | "RESOURCE";
  is_active: boolean;
}

export interface BackendProject {
  id: number;
  name: string;
  description: string;
  status: "ACTIVE" | "ON_HOLD" | "REVOKED" | "COMPLETED" | "DELETED";
  team_size: number;
  lead?: BackendUser | null;
  members?: BackendUser[];
  created_at: string;
  task_count?: number;
  delegated_to: BackendUser[];
}

export interface BackendTask {
  id: number;

  title: string;
  description: string;

  project: number;
  project_name: string;

  project_created_by?: BackendUser | null;
  project_delegated_to?: BackendUser[];
  project_managers?: BackendUser[];

  category:
    | "BUG"
    | "NEW_DEVELOPMENT"
    | "REWORK"
    | "MINOR_CHANGE"
    | "PROPOSAL"
    | "SECURITY_TESTING"
    | "REPORTING"
    | "RESEARCH"
    | "DOCUMENTATION"
    | "DESIGN";

  priority: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

  status:
  | "NEW"
  | "IN_PROGRESS"
  | "REVIEW_PENDING"
  | "REVIEW_IN_PROGRESS"
  | "TESTING_FAILED"
  | "DEPLOYMENT_PENDING"
  | "ON_HOLD"
  | "CANCELLED"
  | "COMPLETED"
  | "CLOSED";

  assignees?: BackendUser[];
  reviewers?: BackendUser[];

  delegated_to?: BackendUser[];

  created_by?: BackendUser | null;
  closed_by?: BackendUser | null;

  planned_completion_date?: string | null;

  start_date?: string | null;
  closure_date?: string | null;

  remarks?: string;

  hold_reason?: string | null;
  cancel_reason?: string | null;

  previous_status?: string | null;

  created_at: string;
  updated_at: string;
}

export interface BackendTaskComment {
  id: number;
  comment: string;
  attachment_url?: string | null;
  created_at: string;
  user: {
    id: number;
    username: string;
    full_name: string;
    role: string;
  };
}

export function roleToUi(role: BackendUser["role"]): AppUser["role"] {
  if (role === "SUPER_ADMIN") return "Super Admin";
  if (role === "PROJECT_MANAGER") return "Project Manager";
  return "Resource";
}

export function roleToApi(role: AppUser["role"]): BackendUser["role"] {
  if (role === "Super Admin") return "SUPER_ADMIN";
  if (role === "Project Manager") return "PROJECT_MANAGER";
  return "RESOURCE";
}

export function mapUser(user: BackendUser): AppUser {
  return {
    id: String(user.id),
    name:
      user.full_name ||
      `${user.first_name} ${user.last_name}`.trim() ||
      user.username,
    email: user.email,
    role: roleToUi(user.role),
  };
}

export function mapProject(project: BackendProject): Project {
  const uiStatus: Project["status"] =
    project.status === "COMPLETED"
      ? "Completed"
      : project.status === "ON_HOLD"
        ? "On Hold"
        : project.status === "REVOKED"
          ? "Revoked"
          : project.status === "DELETED"
            ? "Deleted"
            : "Active";
  return {
    id: String(project.id),
    // code: `TT-${100 + project.id}`,
    code: `TC-${100 + project.id}`,
    name: project.name,
    description: project.description,
    ownerId: String(project.lead?.id ?? ""),
    // status: project.status === "COMPLETED" ? "Completed" : "Active",
    status: uiStatus,
    // teamSize: project.members?.length ?? 0,
    teamSize: project.team_size,
    dueDate: "",
    createdAt: project.created_at?.slice(0, 10) || "",
    delegatedToIds: project.delegated_to?.map((user) => String(user.id)) || [],

    delegatedToNames: project.delegated_to?.map((user) => user.full_name) || [],

    // Needed by the "Manage Members" modal on the projects page
    members: project.members?.map(mapUser) ?? [],
  };
}

export function mapTask(task: BackendTask): Task {
  return {
    id: String(task.id),

    title: task.title,
    description: task.description,

    projectId: String(task.project),
    project_name: task.project_name,

    projectCreatedById: String(task.project_created_by?.id ?? ""),

    projectDelegatedTo:
      task.project_delegated_to?.map((user) => String(user.id)) ?? [],

    projectDelegatedToNames:
      task.project_delegated_to?.map(
        (user) => user.full_name || user.username,
      ) ?? [],

    projectManagers: task.project_managers?.map((user) => String(user.id)) ?? [],
    projectManagersNames:
      task.project_managers?.map(
        (user) => user.full_name || user.username,
      ) ?? [],

    assigneeIds: task.assignees?.map((user) => String(user.id)) ?? [],

    assigneeNames:
      task.assignees?.map((user) => user.full_name || user.username) ?? [],

    reviewerIds: task.reviewers?.map((user) => String(user.id)) ?? [],

    reviewerNames:
      task.reviewers?.map((user) => user.full_name || user.username) ?? [],

    delegatedTo: task.delegated_to?.map((user) => String(user.id)) ?? [],

    delegatedToNames:
      task.delegated_to?.map((user) => user.full_name || user.username) ?? [],

    createdById: String(task.created_by?.id ?? ""),

    category: task.category,

    priority: task.priority,

    status: task.status,

    plannedCompletionDate: task.planned_completion_date ?? "",

    startDate: task.start_date ?? null,

    closureDate: task.closure_date ?? null,

    remarks: task.remarks ?? "",

    holdReason: task.hold_reason ?? null,

    cancelReason: task.cancel_reason ?? null,

    previousStatus: task.previous_status ?? null,

    createdAt: task.created_at,

    updatedAt: task.updated_at,
  };
}

export function mapTaskComment(comment: BackendTaskComment): TaskComment {
  return {
    id: comment.id,

    comment: comment.comment,

    attachmentUrl: comment.attachment_url,

    createdAt: comment.created_at,

    user: {
      id: String(comment.user.id),

      fullName: comment.user.full_name,

      username: comment.user.username,

      role: comment.user.role,
    },
  };
}

export async function loginWithEmail(email: string, password: string) {
  const payload = await apiRequest<{
    access: string;
    refresh: string;
    user: BackendUser;
  }>("/auth/token/", {
    method: "POST",
    body: { email, password },
    authenticated: false,
  });

  const user = mapUser(payload.user);
  window.localStorage.setItem(
    "first_name",
    user.name.split(" ")[0] || user.name,
  );
  window.localStorage.setItem(
    "last_name",
    user.name.split(" ").slice(1).join(" "),
  );
  window.localStorage.setItem("email", user.email);
  window.localStorage.setItem("id", user.id);
  return user;
}

export async function fetchMe() {
  const payload = await apiRequest<{ user: BackendUser }>("/auth/me/");
  return mapUser(payload.user);
}

export interface BackendTaskUser {
  id: number;
  username: string;
  full_name: string;
  email: string;
  role: string;
}
