"use client";
import React, { useState, useEffect } from "react";
import Breadcrumbs from "@/components/Breadcrumbs";
import Tooltip from "@/components/Tooltip";
import TableSkeleton from "@/components/TableSkeleton";
import { callBackend } from "@/lib/helpers";
import AlertDiv from "@/components/AlertDiv";
import MultiSelectDropdown from "@/components/MultiselectDropdown";
import LoadingOverlay from "@/components/LoadingOverlay";
import { Check, X } from "@deemlol/next-icons";

export default function UserAddPage() {

    const [isLoading, setIsLoading] = useState(true);
    const [isFullLoading, setIsFullLoading] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [roles, setRoles] = useState<any[]>([]);
    const [firstName, setFirstName] = useState("");
    const [lastName, setLastName] = useState("");
    const [email, setEmail] = useState("")
    const [designation, setDesignation] = useState("");
    const [password, setPassword] = useState("");
    const [selectedRoles, setSelectedRoles] = useState<any[]>([]);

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
            console.error("FAILED TO GET ROLES DATA:", e);
            setError("Something went wrong!");
        }
    }

    const fetchFields = async () => {
        setError("");
        setSuccess("");
        setIsLoading(true);
        fetchRoles();
        setTimeout(() => {
            setIsLoading(false);
        }, 1000);
    }

    const addUser = async () => {
        setError("");
        setSuccess("");
        setIsFullLoading(true);

        if (!(selectedRoles.length > 0 && firstName.length > 0 && lastName.length > 0 && email.length > 0 && password.length > 0)) {
            setError("All required fields must be filled");
            setIsFullLoading(false);
            return;
        }

        try {

            const payload: Record<string, any> = {
                first_name: firstName,
                last_name: lastName,
                roles: selectedRoles,
                email: email,
                password: password
            };

            if (designation) {
                payload.designation = designation;
            }

            const { data } = await callBackend("register/", "POST", payload);
            if (data.error) {
                setError(data.error);
                return;
            }

            setSuccess("User created successfully")
        } catch (e) {
            console.error("ADD USER ERROR: ", e);
            setError("Something went wrong!");
        } finally {
            setIsFullLoading(false);
        }
    }

    useEffect(() => {
        fetchFields();
    }, []);

    const resetForm = () => {
        setFirstName("");
        setLastName("");
        setEmail("");
        setDesignation("");
        setPassword("");
        setSelectedRoles([]);
    }

    const breadcrumbs = [
        { label: "Home", href: "/" },
        { label: "Users", href: "/users" },
        { label: "Add" },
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
                            await addUser();
                        }}
                            onReset={async (e) => {
                                e.preventDefault();
                                resetForm();
                            }}
                            className="text-[13px] grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="font-medium text-slate-700 dark:text-slate-300">First Name<span className="text-traffic-red super text-xl">*</span></label>
                                <Tooltip text="Enter First Name">
                                    <input type="text" placeholder="Enter first name" value={firstName ?? "-"} onChange={(e) => setFirstName(e.target.value)}
                                        className="mt-1 w-full text-[13px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 rounded-lg py-2 px-2 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                                </Tooltip>
                            </div>
                            <div>
                                <label className="font-medium text-slate-700 dark:text-slate-300">Last Name<span className="text-traffic-red super text-xl">*</span></label>
                                <Tooltip text="Enter Last Name">
                                    <input type="text" placeholder="Enter last name" value={lastName ?? "-"}
                                        onChange={(e) => setLastName(e.target.value)}
                                        className="mt-1 w-full text-[13px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 rounded-lg py-2 px-2 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                                </Tooltip>
                            </div>
                            <div>
                                <label className="font-medium text-slate-700 dark:text-slate-300">Email Address (Organization)<span className="text-traffic-red super text-xl">*</span></label>
                                <Tooltip text="Enter Email">
                                    <input type="email" placeholder="Enter email" value={email ?? "-"}
                                        onChange={(e) => setEmail(e.target.value)}
                                        className="mt-1 w-full text-[13px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 rounded-lg py-2 px-2 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                                </Tooltip>
                            </div>
                            <div>
                                <label className="font-medium text-slate-700 dark:text-slate-300">Designation<span className="text-transparent text-xl">*</span></label>
                                <Tooltip text="Enter Designation">
                                    <input type="text" placeholder="Enter designation" value={designation ?? "-"}
                                        onChange={(e) => setDesignation(e.target.value)}
                                        className="mt-1 w-full text-[13px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 rounded-lg py-2 px-2 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                                </Tooltip>
                            </div>
                            <div>
                                <label className="font-medium text-slate-700 dark:text-slate-300">Roles<span className="text-traffic-red text-xl">*</span></label>
                                <Tooltip text="Enter Roles">
                                    <MultiSelectDropdown options={roles.map(r => ({ id: r.id, label: r.name }))}
                                        preSelectedIds={selectedRoles} onChange={(selectedIds) => setSelectedRoles(selectedIds)} />
                                </Tooltip>
                            </div>
                            <div>
                                <label className="font-medium text-slate-700 dark:text-slate-300">Password<span className="text-traffic-red super text-xl">*</span></label>
                                <Tooltip text="Enter Password">
                                    <input
                                        type="password"
                                        placeholder="Enter password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        className="mt-1 w-full text-[13px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 rounded-lg py-2 px-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                </Tooltip>
                            </div>
                            <div className="md:col-span-2 flex gap-3 ml-auto mt-auto w-fit">
                                <Tooltip text="Cancel">
                                    <button type="reset"
                                        className="cursor-pointer w-fit flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 px-4 py-2 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                                        <X className="size-4" /> Cancel
                                    </button>
                                </Tooltip>
                                <Tooltip text="Submit">
                                    <button type="submit" className="cursor-pointer w-fit flex items-center gap-1 rounded-lg bg-[#00338d] hover:bg-[#002266] text-white px-4 py-2 font-semibold">
                                        <Check className="size-4" />
                                        Submit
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
