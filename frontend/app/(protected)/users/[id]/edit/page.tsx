"use client";
import React, { useState, useEffect, use } from "react";
import Breadcrumbs from "@/components/Breadcrumbs";
import Tooltip from "@/components/Tooltip";
import TableSkeleton from "@/components/TableSkeleton";
import { callBackend } from "@/lib/helpers";
import AlertDiv from "@/components/AlertDiv";
import MultiSelectDropdown from "@/components/MultiselectDropdown";
import LoadingOverlay from "@/components/LoadingOverlay";
import { Check, X } from "@deemlol/next-icons";

export default function UserEditPage({ params }: { params: Promise<{ id: string }> }) {

    const { id } = use(params);

    const [isLoading, setIsLoading] = useState(true);
    const [isFullLoading, setIsFullLoading] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [roles, setRoles] = useState<any[]>([]);
    const [perms, setPerms] = useState<any[]>([]);
    const [user, setUser] = useState<any>({});
    const [firstName, setFirstName] = useState("");
    const [designation, setDesignation] = useState("");
    const [lastName, setLastName] = useState("");
    const [email, setEmail] = useState("");
    const [selectedRoles, setSelectedRoles] = useState<any[]>([]);
    const [selectedPerms, setSelectedPerms] = useState<any[]>([]);

    const fetchRoles = async () => {
        try {
            const url = "roles/?all=true";
            const { data } = await callBackend(url);
            if (data.error) {
                setError(data.error);
                return;
            }
            const resData = data.data as any;
            setRoles(resData.records);
        } catch (e) {
            console.error("FAILED TO GET CLIENT DATA:", e);
            setError("Something went wrong!");
        }
    }

    const fetchPerms = async () => {
        try {
            const url = "permissions/?all=true";
            const { data } = await callBackend(url);
            if (data.error) {
                setError(data.error);
                return;
            }
            const resData = data.data as any;
            setPerms(resData.records);
        } catch (e) {
            console.error("FAILED TO GET CLIENT DATA:", e);
            setError("Something went wrong!");
        }
    }

    const fetchUser = async () => {
        try {
            const url = "users/" + id + "/";
            const { data } = await callBackend(url);
            if (data.error) {
                setError(data.error);
                return;
            }
            const resData = data.data as any;
            setUser(resData);
            setFirstName(resData.first_name);
            setLastName(resData.last_name);
            setEmail(resData.email);
            setDesignation(resData.designation);
            setSelectedRoles(resData.roles.map((r: any) => r.id));
            setSelectedPerms(resData.permissions.map((p: any) => p.id));
        } catch (e) {
            console.error("FAILED TO GET CLIENT DATA:", e);
            setError("Something went wrong!");
        }
    }

    const fetchFields = async () => {
        setError("");
        setSuccess("");
        setIsLoading(true);
        fetchRoles();
        fetchPerms();
        fetchUser();
        setTimeout(() => {
            setIsLoading(false);
        }, 1000);
    }

    const updateData = async () => {
        setError("");
        setSuccess("");
        setIsFullLoading(true);

        if (selectedRoles.length == 0 || selectedPerms.length == 0) {
            setError("Roles or permissions cannot be empty");
            setIsFullLoading(false);
            return;
        }

        try {
            const url = "users/" + id + "/";
            const payload: Record<string, any> = {
                first_name: firstName,
                last_name: lastName,
                designation: designation,
                roles: selectedRoles,
                permissions: selectedPerms,
            };

            if (email != user.email) {
                payload.email = email;
            }

            const { data } = await callBackend(url, "PATCH", payload);
            if (data.error) {
                setError(data.error);
                return;
            }
            setSuccess(data.message || "");
        } catch (e) {
            console.error("UPDATE USER ERROR: ", e);
            setError("Something went wrong!");
        } finally {
            setIsFullLoading(false);
        }
    }


    useEffect(() => {
        fetchFields();
    }, []);

    const breadcrumbs = [
        { label: "Home", href: "/" },
        { label: "Users", href: "/users" },
        { label: "Edit User" }
    ];

    return (
        <>
            <Breadcrumbs items={breadcrumbs} />

            {isFullLoading && <LoadingOverlay />}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-xl shadow-sm flex flex-col gap-6 w-auto">
                {isLoading ? (
                    <TableSkeleton />
                ) : (
                    <>
                        {error && <AlertDiv type="error" message={error} />}
                        {success && <AlertDiv type="success" message={success} />}
                        <form onSubmit={async (e) => {
                            e.preventDefault();
                            await updateData();
                        }}
                            onReset={async (e) => {
                                e.preventDefault();
                                await fetchFields();
                            }}
                            className="text-[13px] grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="font-medium text-slate-700 dark:text-slate-300">First Name</label>
                                <Tooltip text="Edit First Name">
                                    <input type="text" placeholder="Enter first name" value={firstName ?? "-"} onChange={(e) => setFirstName(e.target.value)}
                                        className="mt-1 w-full text-[13px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 rounded-lg py-2 px-2 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                                </Tooltip>
                            </div>

                            <div>
                                <label className="font-medium text-slate-700 dark:text-slate-300">Last Name</label>
                                <Tooltip text="Edit Last Name">
                                    <input type="text" placeholder="Enter last name" value={lastName ?? "-"} onChange={(e) => setLastName(e.target.value)}
                                        className="mt-1 block w-full text-[13px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 rounded-lg py-2 px-2 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                                </Tooltip>
                            </div>

                            <div>
                                <label className="font-medium text-slate-700 dark:text-slate-300">Email</label>
                                <Tooltip text="Edit Email">
                                    <input type="email" placeholder="Enter email" value={email ?? "-"} onChange={(e) => setEmail(e.target.value)}
                                        className="mt-1 block w-full text-[13px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 rounded-lg py-2 px-2 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                                </Tooltip>
                            </div>

                            <div>
                                <label className="font-medium text-slate-700 dark:text-slate-300">Designation</label>
                                <Tooltip text="Edit Designation">
                                    <input type="text" placeholder="Enter designation" value={designation ?? "-"} onChange={(e) => setDesignation(e.target.value)}
                                        className="mt-1 block w-full text-[13px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 rounded-lg py-2 px-2 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                                </Tooltip>
                            </div>

                            <div>
                                <label className="font-medium text-slate-700 dark:text-slate-300">Roles</label>
                                <Tooltip text="Edit Roles">
                                    <MultiSelectDropdown options={roles.map(r => ({ id: r.id, label: r.name }))} preSelectedIds={selectedRoles} onChange={(selectedIds) => setSelectedRoles(selectedIds)} />
                                </Tooltip>
                            </div>

                            <div>
                                <label className="font-medium text-slate-700 dark:text-slate-300">Permissions</label>
                                <Tooltip text="Edit Permissions">
                                    <MultiSelectDropdown options={perms.map(p => ({ id: p.id, label: p.name }))} preSelectedIds={selectedPerms} onChange={(selectedIds) => setSelectedPerms(selectedIds)} />
                                </Tooltip>
                            </div>

                            <div></div>
                            <div></div>

                            <div className="flex gap-3 ml-auto mt-auto w-fit">
                                <Tooltip text="Reset Data">
                                    <button type="reset" className="cursor-pointer w-fit flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 px-4 py-2 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                                        <X className="size-4" />Cancel
                                    </button>
                                </Tooltip>
                                <Tooltip text="Update User">
                                    <button type="submit" className="cursor-pointer w-fit flex items-center gap-1 rounded-lg bg-[#00338d] hover:bg-[#002266] text-white px-4 py-2 font-semibold">
                                        <Check className="size-4" /> Update
                                    </button>
                                </Tooltip>
                            </div>
                        </form>
                    </>
                )}
            </div >
        </>
    );
}
