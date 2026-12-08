"use client";
import React, { use, useEffect, useState } from "react";
import Breadcrumbs from "@/components/Breadcrumbs";
import TableSkeleton from "@/components/TableSkeleton";
import AlertDiv from "@/components/AlertDiv";
import { callBackend, formatLocalDateTime } from "@/lib/helpers";
import InfoGrid from "@/components/InfoGrid";

export default function UserView({ params }: { params: Promise<{ id: string }> }) {

    const { id } = use(params);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState("");
    const [user, setUser] = useState<any>({});

    const fetchData = async () => {
        try {
            const url = "users/" + id + "/";
            const { data } = await callBackend(url);
            if (data.error) {
                setError(data.error);
                return;
            }
            const resData = data.data as any;
            const userData = {
                created_at: formatLocalDateTime(resData.created_at),
                updated_at: formatLocalDateTime(resData.updated_at),
                name: resData.first_name + " " + resData.last_name,
                email: resData.email,
                client: resData.client.name,
                roles: resData.roles.map((r: any) => r.name).join(", "),
                permissions: resData.permissions.map((p: any) => p.name).join(", "),
                status: resData.is_active ? "Active" : "Inactive",
            }
            setUser(userData);
        } catch (e) {
            console.error("GET USER DATA ERROR: ", e);
            setError("Something went wrong!");
        } finally {
            setIsLoading(false);
        }
    }

    useEffect(() => {
        fetchData();
    }, [])

    return (
        <>
            <div className="flex-1">
                <div className="text-[13px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-xl shadow-sm flex flex-col gap-4">
                    {isLoading ? (
                        <TableSkeleton />
                    ) : (
                        <>
                            {error && <AlertDiv type="error" message={error} />}
                            <InfoGrid rows={[
                                ["Created At", user.created_at],
                                ["Updated At", user.updated_at],
                                ["Name", user.name],
                                ["Email", user.email],
                                ["Client", user.client],
                                ["Roles", user.roles],
                                ["Permissions", user.permissions],
                                ["Status", user.status],
                            ]} />
                        </>
                    )}
                </div>
            </div>
        </>
    );
}