// New One (18/06/2026)
import { apiRequest, clearAuth } from '@/lib/api';
import { ROUTES } from '@/lib/paths';

interface BackendResult {
  data: {
    status?: boolean;
    data?: unknown;
    meta?: { total_requests: number };
    error?: string;
    message?: string;
    auth_url?: string;
  };
  res: {
    status: number;
  };
}

export async function callBackend(
  path: string,
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' = 'GET',
  payload: unknown = {},
  authenticated = true,
): Promise<BackendResult> {
  try {
    const data = await apiRequest<unknown>(
      path.startsWith('/') ? path : `/${path}`,
      {
        method,
        body: method === 'GET' ? undefined : payload,
        authenticated,
      },
    );

    return {
      data: {
        status: true,
        data,
        meta: {
          total_requests: Array.isArray(data) ? data.length : 1,
        },
      },
      res: {
        status: 200,
      },
    };
  } catch (error) {
    const err = error as {
      message?: string;
      status?: number;
    };

    if (err.status === 401) {
      clearAuth();

      if (typeof window !== 'undefined') {
        window.location.href = ROUTES.LOGIN;
      }
    }

    return {
      data: {
        status: false,
        error: err.message || 'Request failed',
      },
      res: {
        status: err.status || 500,
      },
    };
  }
}

export function formatLocalDateTime(isoString: string) {
  const userTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const date = new Date(isoString);
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: userTimeZone,
  });
}

export function formatTaskCategory(category: string) {
  return category
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function formatTaskStatus(status: string) {
  return status
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function formatDate(dateVal: string | null | undefined): string {
  if (!dateVal) return '-';
  const cleanDateStr = String(dateVal).split('T')[0];
  const parts = cleanDateStr.split(/[-/]/);
  if (parts.length === 3) {
    let year = 0;
    let month = 0;
    let day = 0;

    if (parts[0].length === 4) {
      year = parseInt(parts[0], 10);
      month = parseInt(parts[1], 10) - 1;
      day = parseInt(parts[2], 10);
    } else if (parts[2].length === 4) {
      year = parseInt(parts[2], 10);
      month = parseInt(parts[1], 10) - 1;
      day = parseInt(parts[0], 10);
    }

    if (year > 0 && month >= 0 && month < 12 && day > 0 && day <= 31) {
      const date = new Date(year, month, day);
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    }
  }

  const date = new Date(String(dateVal));
  if (isNaN(date.getTime())) return String(dateVal);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function validateAttachmentFile(file: File): {
  valid: boolean;
  error?: string;
} {
  // 1. Max 3 MB
  const MAX_SIZE = 3 * 1024 * 1024;
  if (file.size > MAX_SIZE) {
    return { valid: false, error: 'File size exceeds the 3 MB limit.' };
  }

  // 2. Double extension check (e.g., script.php.pdf)
  const parts = file.name.split('.');
  if (parts.length > 2) {
    return {
      valid: false,
      error: 'Files with multiple extensions are not allowed.',
    };
  }

  // 3. Allowed extensions & MIME types
  const ext = parts.pop()?.toLowerCase() || '';
  const allowedExts = [
    'jpg',
    'jpeg',
    'png',
    'webp',
    'pdf',
    'xls',
    'xlsx',
    'csv',
  ];
  const allowedMimes = [
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/pdf',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/csv',
  ];

  if (!allowedExts.includes(ext) || !allowedMimes.includes(file.type)) {
    return {
      valid: false,
      error:
        'Invalid file type. Only images, PDFs, and Excel/CSV sheets are allowed.',
    };
  }

  return { valid: true };
}

export function formatAttachmentUrl(rawUrl?: string | null): string {
  if (!rawUrl) return '';

  // 1. If it's an absolute URL (e.g. http://localhost:8000/media/...), return it directly
  if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) {
    return rawUrl;
  }

  // 2. If it's a relative path starting with /media/ or media/, prepend backend base URL
  const baseUrl =
    process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8000';
  const cleanPath = rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`;
  return `${baseUrl.replace(/\/$/, '')}${cleanPath}`;
}

export function formatStatusLabel(status: string) {
    switch (status) {
      case "NEW":
        return "New";
      case "IN_PROGRESS":
        return "In Progress";
      case "REVIEW_PENDING":
        return "Review Pending";
      case "REVIEW_IN_PROGRESS":
        return "Review In Progress";
      case "TESTING_FAILED":
        return "Testing Failed";
      case "DEPLOYMENT_PENDING":
        return "Deployment Pending";
      case "ON_HOLD":
        return "On Hold";
      case "CANCELLED":
        return "Cancelled";
      case "COMPLETED":
        return "Completed";
      case "CLOSED":
        return "Closed";
      default:
        return status;
    }
  }