// New One [1] (19/06/2026)

export type RoleName = "Super Admin" | "Project Manager" | "Resource";

export interface AppUser {
  id: string;
  name: string;
  email: string;
  role: RoleName;
}

export interface Project {
  id: string;
  code: string;
  name: string;
  description: string;
  ownerId: string;
  status: "Active" | "On Hold" | "Revoked" | "Completed" | "Deleted";
  teamSize: number;
  dueDate: string;
  createdAt: string;
  delegatedToIds: string[];
  delegatedToNames: string[];
  members?: AppUser[];
}

export interface Task {
  id: string;

  title: string;
  description: string;

  projectId: string;
  project_name: string;
  projectCreatedById: string;

  projectDelegatedTo: string[];
  projectDelegatedToNames: string[];

  projectManagers: string[];
  projectManagersNames: string[];

  assigneeIds: string[];
  assigneeNames: string[];
  reviewerIds: string[];
  reviewerNames: string[];

  delegatedTo: string[];
  delegatedToNames: string[];

  createdById: string;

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

  plannedCompletionDate: string;

  startDate: string | null;
  closureDate: string | null;

  remarks: string;

  holdReason?: string | null;
  cancelReason?: string | null;

  previousStatus?: string | null;

  createdAt: string;
  updatedAt: string;

  attachments?: string[];
}

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  link: string;
  unread: boolean;
  createdAt?: string;
  taskId?: number | null;
}

export interface TaskComment {
  id: number;

  comment: string;

  attachmentUrl?: string | null;

  createdAt: string;

  user: {
    id: string;
    fullName: string;
    username: string;
    role: string;
  };
}

export type StatCardColor =
  | "blue"
  | "amber"
  | "green"
  | "red"
  | "purple"
  | "slate";

export interface TaskUser {
  id: number;
  username: string;
  full_name: string;
  email: string;
  role: string;
}

export interface WorkloadItem {
  id: number;
  name: string;
  initials: string;
  task_count: number;
}

export interface CompletionTrendItem {
  date: string;
  created: number;
  completed: number;
}

export interface TimelinessStats {
  open_total: number;
  open_on_track: number;
  open_delayed: number;
  completed_on_time: number;
  completed_late: number;
}

export interface EmployeeDistributionItem {
  id: number;
  name: string;
  role: string;

  assigned: number;
  completed: number;
  completed_on_time: number;
  completed_delayed: number;
  on_hold: number;

  completion_rate: number;
  on_time_rate: number;

  performance: number;

  performance_band:
    | "EXCELLENT"
    | "GOOD"
    | "NEEDS_ATTENTION"
    | "CRITICAL";
}

export const PRIORITY_OPTIONS = [
  { label: "Low", value: "LOW" },
  { label: "Medium", value: "MEDIUM" },
  { label: "High", value: "HIGH" },
  { label: "Critical", value: "CRITICAL" },
] as const;

export const CATEGORY_OPTIONS = [
  {
    label: "Bug",
    value: "BUG",
  },
  {
    label: "New Development",
    value: "NEW_DEVELOPMENT",
  },
  {
    label: "Rework",
    value: "REWORK",
  },
  {
    label: "Minor Change",
    value: "MINOR_CHANGE",
  },
  {
    label: "Proposal",
    value: "PROPOSAL",
  },
  {
    label: "Security Testing",
    value: "SECURITY_TESTING",
  },
  {
    label: "Reporting",
    value: "REPORTING",
  },
  {
    label: "Research",
    value: "RESEARCH",
  },
  {
    label: "Documentation",
    value: "DOCUMENTATION",
  },
  {
    label: "Design",
    value: "DESIGN",
  },
] as const;