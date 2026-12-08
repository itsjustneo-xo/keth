"use client";

import { useEffect, useMemo, useState } from "react";
import Breadcrumbs from "@/components/Breadcrumbs";
import DataTable, { TableColumn } from "@/components/DataTable";
import Tooltip from "@/components/Tooltip";
import { callBackend } from "@/lib/helpers";
import { mapUser, roleToApi, type BackendUser } from "@/lib/api";
import { useRole } from "@/lib/RoleContext";
import type { AppUser, RoleName } from "@/lib/types";
import {
  Plus,
  X,
  Eye,
  EyeOff,
  Filter,
  Search,
  Trash2,
  Pencil,
} from "lucide-react";
import LoadingOverlay from "@/components/LoadingOverlay";
import Toast from "@/components/Toast";
import ConfirmationModal from "@/components/ConfirmModal";
import DeleteModal from "@/components/DeleteModal";
import BulkDeleteUsersModal from "@/components/BulkDeleteModal";

import UserFilterModal, { UserFilterState } from "@/components/UserFilterModal";
import Badge from "@/components/Badge";
import Avatar from "@/components/Avatar";

export default function UsersPage() {
  const { permissions } = useRole();
  const [currentPage, setCurrentPage] = useState(1);
  const [localUsers, setLocalUsers] = useState<AppUser[]>([]);
  const [filterText, setFilterText] = useState("");
  const [modal, setModal] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [toast, setToast] = useState<{
    type: "success" | "error" | "warning" | "info";
    message: string;
  } | null>(null);

  const [showEditConfirmation, setShowEditConfirmation] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    role: "Resource" as RoleName,
    password: "",
    confirmPassword: "",
  });
  const [validationPopup, setValidationPopup] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<{
    name?: boolean;
    email?: boolean;
  }>({});

  const [deleteUserId, setDeleteUserId] = useState<string | null>(null);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false);
  const [selectedUserIds, setSelectedUserIds] = useState<Set<string>>(
    new Set(),
  );
  const [showFilterModal, setShowFilterModal] = useState(false);

  const [userFilters, setUserFilters] = useState<UserFilterState>({
    users: [],
    roles: [],
  });

  const getUserById = (userId: string) =>
    localUsers.find((user) => user.id === userId);

  const hasActiveFilters = useMemo(() => {
    return (
      (userFilters.users?.length ?? 0) > 0 ||
      (userFilters.roles?.length ?? 0) > 0
    );
  }, [userFilters]);

  const activeFiltersCount = useMemo(() => {
    return (userFilters.users?.length ?? 0) + (userFilters.roles?.length ?? 0);
  }, [userFilters]);

  const handleClearAllFilters = () => {
    setUserFilters({
      users: [],
      roles: [],
    });
    setCurrentPage(1);
  };

  const removeFilterItem = (
    key: keyof UserFilterState,
    valueToRemove: string,
  ) => {
    setUserFilters((prev) => ({
      ...prev,
      [key]: (prev[key] || []).filter((val) => val !== valueToRemove),
    }));
    setCurrentPage(1);
  };

  const activeFilterChips = useMemo(() => {
    const chips: React.ReactNode[] = [];

    // Users
    (userFilters.users || []).forEach((userId) => {
      const userName = getUserById(userId)?.name || userId;
      chips.push(
        <span
          key={`user-${userId}`}
          className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 px-2.5 py-1 rounded-md font-medium text-xs shadow-sm"
        >
          User: {userName}
          <button
            onClick={() => removeFilterItem("users", userId)}
            className="hover:text-red-500 font-bold focus:outline-none cursor-pointer ml-1 text-slate-400"
          >
            ×
          </button>
        </span>,
      );
    });

    // Roles
    (userFilters.roles || []).forEach((role) => {
      chips.push(
        <span
          key={`role-${role}`}
          className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 px-2.5 py-1 rounded-md font-medium text-xs shadow-sm"
        >
          Role: {role}
          <button
            onClick={() => removeFilterItem("roles", role)}
            className="hover:text-red-500 font-bold focus:outline-none cursor-pointer ml-1 text-slate-400"
          >
            ×
          </button>
        </span>,
      );
    });
    return chips;
  }, [userFilters, localUsers]);

  const [pageSize, setPageSize] = useState(20);

  const filteredUsers = useMemo(() => {
    const normalized = filterText.trim().toLowerCase();

    return localUsers.filter((user) => {
      const matchesText =
        normalized.length === 0 ||
        user.name.toLowerCase().includes(normalized) ||
        user.email.toLowerCase().includes(normalized) ||
        user.role.toLowerCase().includes(normalized);

      const matchesUsers =
        (userFilters.users?.length ?? 0) === 0 ||
        userFilters.users.includes(user.id);

      const matchesRoles =
        (userFilters.roles?.length ?? 0) === 0 ||
        userFilters.roles.includes(user.role);

      return matchesText && matchesUsers && matchesRoles;
    });
  }, [localUsers, filterText, userFilters]);

  const paged = filteredUsers.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  const canDeleteUser = permissions.canDeleteUser;
  const canEditUser = permissions.canEditUser;

  useEffect(() => {
    void reloadUsers();
  }, []);

  async function reloadUsers() {
    const { data } = await callBackend("users/");

    if (!data.status) {
      setToast({
        type: "error",
        message: "Failed to load users",
      });
      return;
    }

    setLocalUsers(((data.data as BackendUser[]) || []).map(mapUser));
  }

  async function saveUser() {
    try {
      setLoading(true);

      const nameParts = form.name.trim().split(/\s+/);
      const firstName = nameParts[0] || "";
      const lastName = nameParts.slice(1).join(" ");

      const payload = {
        username: form.email.trim().split("@")[0],
        first_name: firstName,
        last_name: lastName,
        email: form.email.trim(),
        role: roleToApi(form.role),
        is_active: true,
        ...(editingUserId ? {} : { password: form.password }),
      };

      const response = editingUserId
        ? await callBackend(`users/${editingUserId}/`, "PATCH", payload)
        : await callBackend("users/", "POST", payload);

      // Handle API errors returned by callBackend
      if (!response.data.status) {
        const backendError = String(response.data.error || "");

        throw new Error(
          backendError.includes("A user with that username already exists")
            ? "A user with that email already exists."
            : backendError ||
                (editingUserId
                  ? "Failed to edit user"
                  : "Failed to create user"),
        );
      }

      await reloadUsers();

      setToast({
        type: "success",
        message: editingUserId
          ? `User ${form.name} edited successfully`
          : `User ${form.name} created successfully`,
      });

      closeModal();
    } catch (error) {
      console.error("Save user error:", error);

      setToast({
        type: "error",
        message:
          error instanceof Error
            ? error.message
            : editingUserId
              ? "Failed to edit user"
              : "Failed to create user",
      });
    } finally {
      setLoading(false);
    }
  }

  async function deleteUser(userId: string) {
    try {
      setLoading(true);

      const response = await callBackend(`users/${userId}/`, "DELETE");

      if (!response.data.status) {
        throw new Error(
          typeof response.data.error === "string"
            ? response.data.error
            : "Failed to delete user",
        );
      }

      await reloadUsers();

      setSelectedUserIds((prev) => {
        const next = new Set(prev);
        next.delete(userId);
        return next;
      });

      setToast({
        type: "success",
        message: "User deleted successfully",
      });
    } catch (error) {
      console.error("Delete user error:", error);

      setToast({
        type: "error",
        message:
          error instanceof Error ? error.message : "Failed to delete user",
      });
    } finally {
      setLoading(false);
    }
  }

  function toggleSelectUser(userId: string) {
    setSelectedUserIds((prev) => {
      const next = new Set(prev);

      if (next.has(userId)) {
        next.delete(userId);
      } else {
        next.add(userId);
      }

      return next;
    });
  }

  const allPagedSelected =
    paged.length > 0 && paged.every((user) => selectedUserIds.has(user.id));

  function toggleSelectAllPaged() {
    setSelectedUserIds((prev) => {
      const next = new Set(prev);

      if (allPagedSelected) {
        paged.forEach((user) => next.delete(user.id));
      } else {
        paged.forEach((user) => next.add(user.id));
      }

      return next;
    });
  }

  function closeModal() {
    setModal(false);
    setEditingUserId(null);
    setForm({
      name: "",
      email: "",
      role: "Resource",
      password: "",
      confirmPassword: "",
    });
    setFormErrors({});
  }

  async function deleteSelectedUsers() {
    try {
      setLoading(true);

      await Promise.all(
        [...selectedUserIds].map((id) => callBackend(`users/${id}/`, "DELETE")),
      );

      await reloadUsers();

      setSelectedUserIds(new Set());

      setToast({
        type: "success",
        message: "Selected users deleted successfully",
      });
    } catch {
      setToast({
        type: "error",
        message: "Failed to delete selected users",
      });
    } finally {
      setLoading(false);
    }
  }

  function openAddModal() {
    if (!permissions.canAddTeamMembers) return;
    setEditingUserId(null);
    setForm({
      name: "",
      email: "",
      role: "Resource",
      password: "",
      confirmPassword: "",
    });
    setModal(true);
  }

  function handlePageSizeChange(newPageSize: number) {
    setPageSize(newPageSize);
    setCurrentPage(1);
  }

  function openEditModal(user: AppUser) {
    if (!permissions.canEditUser) return;
    setEditingUserId(user.id);
    setForm({
      name: user.name,
      email: user.email,
      role: user.role,
      password: "",
      confirmPassword: "",
    });
    setModal(true);
  }

  async function applyAddOrEdit() {
    const errors: { name?: boolean; email?: boolean } = {};
    const issues: string[] = [];

    setFormErrors({});
    setValidationPopup(null);

    const name = form.name.trim();
    const email = form.email.trim();

    // Required fields
    if (!name) {
      errors.name = true;
      issues.push("Name");
    }

    if (!email) {
      errors.email = true;
      issues.push("Email");
    }

    if (issues.length > 0) {
      setFormErrors(errors);
      setValidationPopup(
        `Please fill the mandatory fields: ${issues.join(", ")}`,
      );
      return;
    }

    // Name validation
    if (name.length < 2) {
      setFormErrors({ name: true });
      setValidationPopup("Name must contain at least 2 characters");
      return;
    }

    if (!/^[a-zA-Z\s.'-]+$/.test(name)) {
      setFormErrors({ name: true });
      setValidationPopup(
        "Name can only contain letters, spaces, apostrophes, hyphens and periods",
      );
      return;
    }

    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(email)) {
      setFormErrors({ email: true });
      setValidationPopup("Please enter a valid email address");
      return;
    }

    if (email.length > 254) {
      setFormErrors({ email: true });
      setValidationPopup("Email address is too long");
      return;
    }

    // Create user validations
    if (!editingUserId) {
      if (!form.password.trim()) {
        setValidationPopup("Password is required");
        return;
      }

      if (!form.confirmPassword.trim()) {
        setValidationPopup("Confirm Password is required");
        return;
      }

      if (form.password.length < 8) {
        setValidationPopup("Password must be at least 8 characters long");
        return;
      }

      if (
        !/(?=.*[a-z])/.test(form.password) ||
        !/(?=.*[A-Z])/.test(form.password) ||
        !/(?=.*\d)/.test(form.password)
      ) {
        setValidationPopup(
          "Password must contain at least one uppercase letter, one lowercase letter and one number",
        );
        return;
      }

      if (form.password !== form.confirmPassword) {
        setValidationPopup("Password and Confirm Password do not match");
        return;
      }
    }

    if (editingUserId) {
      setShowEditConfirmation(true);
      return;
    }

    await saveUser();
  }

  const columns: TableColumn[] = [
    ...(permissions.canDeleteUser
      ? [
          {
            key: "select",
            label: (
              <input
                type="checkbox"
                checked={allPagedSelected}
                onChange={toggleSelectAllPaged}
                className="h-4 w-4 cursor-pointer accent-[#00338d]"
              />
            ) as unknown as string,
            render: (_value: unknown, row: Record<string, unknown>) => {
              const user = row as unknown as AppUser;

              return (
                <input
                  type="checkbox"
                  checked={selectedUserIds.has(user.id)}
                  onChange={() => toggleSelectUser(user.id)}
                  className="h-4 w-4 cursor-pointer accent-[#00338d]"
                />
              );
            },
          },
        ]
      : []),
    {
      key: "name",
      label: "Name",
      render: (value) => {
        const name = String(value);
        return (
          <div className="flex items-center gap-2">
            <Avatar name={name} size="sm" />
            <span className="font-medium text-slate-800 dark:text-slate-200">
              {name}
            </span>
          </div>
        );
      },
    },
    { key: "email", label: "Email" },
    {
      key: "role",
      label: "Role",
      align: "center",
      render: (value) => <Badge variant="role" value={String(value)} />,
    },
    {
      key: "actions",
      label: "Actions",
      align: "center",
      render: (_: unknown, row: Record<string, unknown>) => (
        <div className="flex items-center justify-center gap-2">
          {canEditUser && (
            <Tooltip text="Edit User">
              <button
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/30 transition-colors cursor-pointer"
                onClick={() => openEditModal(row as unknown as AppUser)}
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            </Tooltip>
          )}

          {canDeleteUser && (
            <Tooltip text="Delete User">
              <button
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors cursor-pointer"
                onClick={() => {
                  setDeleteUserId(String(row.id));
                  setShowDeleteModal(true);
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </Tooltip>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      {loading && (
        <div className="fixed inset-0 z-100">
          <LoadingOverlay />
        </div>
      )}

      <div className="space-y-4">
        <Breadcrumbs
          items={[
            { label: "Dashboard", href: "/dashboard" },
            { label: "Users" },
          ]}
        />

        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 dark:border-slate-950 bg-white dark:bg-[#00072D] p-3 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 w-full">
            {/* Left Section */}
            <div className="flex items-center gap-2 flex-shrink-0">
              <Tooltip text="Apply filters">
                <button
                  suppressHydrationWarning
                  onClick={() => setShowFilterModal(true)}
                  className="relative flex items-center justify-center border border-slate-200 dark:border-slate-800 rounded-lg w-9 h-9 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-900 cursor-pointer text-slate-700 dark:text-white"
                >
                  <Filter className="h-4 w-4" />
                  {activeFiltersCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 flex h-2 w-2 rounded-full bg-blue-500"></span>
                  )}
                </button>
              </Tooltip>
            </div>

            {/* Center Section */}
            <div className="flex-1 min-w-[280px] relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={filterText}
                onChange={(e) => {
                  setFilterText(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search team members by name, email, or role..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 dark:border-slate-700/80 rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#00338d] dark:focus:ring-blue-500"
              />
            </div>

            {/* Right Section */}
            <div className="flex items-center gap-2 flex-shrink-0">
              {permissions.canDeleteUser && selectedUserIds.size > 0 && (
                <button
                  onClick={() => setShowBulkDeleteModal(true)}
                  className="rounded-lg bg-red-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-red-700 cursor-pointer"
                >
                  Delete Selected ({selectedUserIds.size})
                </button>
              )}
              <Tooltip
                text={
                  !permissions.canAddTeamMembers
                    ? "Your role cannot add team members"
                    : "Add a team member"
                }
              >
                <button
                  className="flex items-center gap-1.5 rounded-lg bg-[#00338d] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#002266] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                  disabled={!permissions.canAddTeamMembers}
                  onClick={openAddModal}
                >
                  <Plus className="h-4 w-4" /> Add Member
                </button>
              </Tooltip>
            </div>
          </div>

          {/* Active Filters row */}
          {hasActiveFilters && (
            <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-900 pt-2 mt-1 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  Apply filters{" "}
                  <span className="bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-full font-bold text-[10px] leading-none">
                    {activeFiltersCount}
                  </span>
                  :
                </span>
                {activeFilterChips}
              </div>
              <button
                onClick={handleClearAllFilters}
                className="flex items-center gap-1.5 text-xs font-semibold text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" /> Clear all
              </button>
            </div>
          )}
        </div>

        <DataTable
          columns={columns}
          rows={paged as unknown as Record<string, unknown>[]}
          currentPage={currentPage}
          pageSize={pageSize}
          totalRecords={filteredUsers.length}
          onPageChange={setCurrentPage}
          onPageSizeChange={handlePageSizeChange}
        />

        {modal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 m-0!">
            <div className="w-full max-w-sm rounded-xl bg-white dark:bg-slate-900 border border-transparent dark:border-slate-800 p-6 shadow-2xl">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-bold text-slate-800 dark:text-slate-100">
                  {editingUserId ? "Edit User" : "Add Team Member"}
                </h2>
                <button
                  className="text-slate-400 dark:text-slate-300 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                  onClick={closeModal}
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Name *
                  </label>
                  <input
                    className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#00338d] ${formErrors.name ? "border-red-500 bg-red-50 dark:bg-red-950/30" : "border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"}`}
                    onChange={(e) => {
                      setForm((prev) => ({ ...prev, name: e.target.value }));
                      setFormErrors((prev) => ({ ...prev, name: false }));
                    }}
                    placeholder="Full name..."
                    value={form.name}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Email *
                  </label>
                  <input
                    className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#00338d] ${formErrors.email ? "border-red-500 bg-red-50 dark:bg-red-950/30" : "border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"}`}
                    onChange={(e) => {
                      setForm((prev) => ({ ...prev, email: e.target.value }));
                      setFormErrors((prev) => ({ ...prev, email: false }));
                    }}
                    placeholder="Email..."
                    value={form.email}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Role
                  </label>
                  <select
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#00338d]"
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        role: e.target.value as RoleName,
                      }))
                    }
                    value={form.role}
                  >
                    <option>Resource</option>
                    <option>Project Manager</option>
                    <option>Super Admin</option>
                  </select>
                </div>
                {!editingUserId && (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Password * {!editingUserId}
                      </label>

                      <div className="relative">
                        <input
                          type={showPassword ? "text" : "password"}
                          value={form.password}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              password: e.target.value,
                            }))
                          }
                          placeholder="Enter password"
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 px-3 py-2 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-[#00338d]"
                        />

                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          className="cursor-pointer absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-white"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Confirm Password * {!editingUserId}
                      </label>

                      <div className="relative">
                        <input
                          type={showConfirmPassword ? "text" : "password"}
                          value={form.confirmPassword}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              confirmPassword: e.target.value,
                            }))
                          }
                          placeholder="Confirm password"
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 px-3 py-2 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-[#00338d]"
                        />

                        <button
                          type="button"
                          onClick={() =>
                            setShowConfirmPassword((prev) => !prev)
                          }
                          className="cursor-pointer absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-white"
                        >
                          {showConfirmPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  </>
                )}
                <button
                  className="w-full rounded-lg bg-[#00338d] py-2 font-semibold text-white hover:bg-[#002266] cursor-pointer"
                  onClick={() => void applyAddOrEdit()}
                >
                  {editingUserId ? "Save Changes" : "Add Member"}
                </button>
              </div>
            </div>
          </div>
        )}

        {validationPopup && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4">
            <div className="w-full max-w-sm rounded-xl bg-white dark:bg-slate-900 border border-transparent dark:border-slate-800 p-6 shadow-2xl">
              <h3 className="mb-2 font-bold text-red-600">Validation Error</h3>
              <p className="mb-4 text-sm text-slate-700 dark:text-slate-300">
                {validationPopup}
              </p>
              <button
                className="w-full rounded-lg bg-[#00338d] py-2 font-semibold text-white hover:bg-[#002266]"
                onClick={() => setValidationPopup(null)}
              >
                OK
              </button>
            </div>
          </div>
        )}
        <ConfirmationModal
          isOpen={showEditConfirmation}
          heading="Edit User"
          statement="Are you sure you want to edit user details?"
          confirmText="Yes"
          cancelText="No"
          confirmColor="green"
          onClose={async (confirmed) => {
            setShowEditConfirmation(false);

            if (confirmed) {
              await saveUser();
            }
          }}
        />

        {toast && (
          <Toast
            type={toast.type}
            message={toast.message}
            onClose={() => setToast(null)}
          />
        )}
        <DeleteModal
          isDeleteModalOpen={showDeleteModal}
          message="Are you sure you want to delete this user?"
          onClose={() => {
            setShowDeleteModal(false);
            setDeleteUserId(null);
          }}
          onConfirm={async () => {
            if (!deleteUserId) return;

            await deleteUser(deleteUserId);

            setShowDeleteModal(false);
            setDeleteUserId(null);
          }}
        />
        <BulkDeleteUsersModal
          show={showBulkDeleteModal}
          count={selectedUserIds.size}
          onClose={() => setShowBulkDeleteModal(false)}
          onConfirm={deleteSelectedUsers}
        />
        <UserFilterModal
          open={showFilterModal}
          users={localUsers}
          appliedFilters={userFilters}
          onApply={(filters) => {
            setUserFilters(filters);
            setCurrentPage(1);
          }}
          onClose={() => setShowFilterModal(false)}
        />
      </div>
    </>
  );
}
