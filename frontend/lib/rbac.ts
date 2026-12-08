import type { RoleName } from "@/lib/types";

export interface Permissions {
  canViewDashboard: boolean;
  canViewProjects: boolean;
  canViewUsers: boolean;
  canCreateProject: boolean;
  canUpdateProject: boolean;
  canDeleteProject: boolean;
  canViewTask: boolean;
  canCreateTask: boolean;
  canEditTask: boolean;
  canDeleteTask: boolean;
  canUpdateTaskStatus: boolean;
  canCloseTask: boolean;
  canCancelTask: boolean;
  canDelegateTask: boolean;
  canDelegateProject: boolean;
  canAddTeamMembers: boolean;
  canEditUser: boolean;
  canDeleteUser: boolean;
}

export const rolePermissions: Record<RoleName, Permissions> = {
  "Super Admin": {
    canViewDashboard: true,
    canViewProjects: true,
    canViewUsers: true,
    canCreateProject: true,
    canUpdateProject: true,
    canDeleteProject: true,
    canViewTask: true,
    canCreateTask: true,
    canEditTask: true,
    canDeleteTask: true,
    canUpdateTaskStatus: true,
    canCloseTask: true,
    canCancelTask: true,
    canDelegateTask: true,
    canDelegateProject: true,
    canAddTeamMembers: true,
    canEditUser: true,
    canDeleteUser: true,
  },
  "Project Manager": {
    canViewDashboard: true,
    canViewProjects: true,
    canViewUsers: true,
    canCreateProject: true,
    canUpdateProject: true,
    canDeleteProject: true,
    canViewTask: true,
    canCreateTask: true,
    canEditTask: true,
    canDeleteTask: true,
    canUpdateTaskStatus: true,
    canCloseTask: true,
    canCancelTask: true,
    canDelegateTask: true,
    canDelegateProject: true,
    canAddTeamMembers: true,
    canEditUser: false,
    canDeleteUser: false,
  },
  Resource: {
    canViewDashboard: true,
    canViewProjects: false,
    canViewUsers: false,
    canCreateProject: false,
    canUpdateProject: false,
    canDeleteProject: false,
    canViewTask: true,
    canCreateTask: true,
    canEditTask: true,
    canDeleteTask: false,
    canUpdateTaskStatus: true,
    canCloseTask: false,
    canCancelTask: true,
    canDelegateTask: true,
    canDelegateProject: false,
    canAddTeamMembers: false,
    canEditUser: false,
    canDeleteUser: false,
  },
};

export function canAccessPath(role: RoleName, pathname: string): boolean {
  const p = rolePermissions[role];
  if (pathname.startsWith("/users")) return p.canViewUsers;
  if (pathname.startsWith("/projects")) return p.canViewProjects;
  if (pathname.startsWith("/tasks")) return p.canViewTask;
  if (pathname.startsWith("/dashboard")) return p.canViewDashboard;
  return true;
}