"use client";

import {
  LayoutDashboard,
  Users,
  ClipboardList,
  ListTodo,
  History,
} from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useRole } from "@/lib/RoleContext";
import Image from "next/image";
import Link from "next/link";
import Tooltip from "./Tooltip";

interface SidebarProps {
  sidebarOpen: boolean;
  setSidebarOpen: (value: boolean) => void;
}

export default function Sidebar({ sidebarOpen, setSidebarOpen }: SidebarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { permissions, isReady, currentUser } = useRole();

  if (!isReady) {
    return null;
  }

  const links = [
    {
      name: "Dashboard",
      href: "/dashboard",
      icon: <LayoutDashboard className="h-5 w-5" />,
      visible: permissions.canViewDashboard,
    },
    {
      name: "Projects",
      href: "/projects",
      icon: <ClipboardList className="h-5 w-5" />,
      visible: permissions.canViewProjects,
    },
    {
      name: "Tasks",
      href: "/tasks",
      icon: <ListTodo className="h-5 w-5" />,
      visible: permissions.canViewTask,
    },
    {
      name: "Users",
      href: "/users",
      icon: <Users className="h-5 w-5" />,
      visible: permissions.canViewUsers,
    },
    {
      name: "Activity Log",
      href: "/activity-logs",
      icon: <History className="h-5 w-5" />,
      visible: currentUser?.role === "Super Admin",
    },
  ].filter((item) => item.visible);

  return (
    <aside
      className={`fixed left-0 top-16 bottom-0 z-30 bg-[#0b286e] dark:bg-[#00072D] text-white transition-all duration-300 ease-in-out ${
        sidebarOpen
          ? "w-64 translate-x-0 p-3 pt-4"
          : "w-16 md:translate-x-0 -translate-x-full p-2 pt-4"
      }`}
    >
      <nav className="space-y-2">
        {links.map((link) => {
          const active = pathname === link.href;
          if (sidebarOpen) {
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => {
                  if (globalThis.innerWidth < 768) {
                    setSidebarOpen(false);
                  }
                }}
                className={`flex w-full items-center gap-2 rounded px-3 py-2 text-left cursor-pointer text-sm ${
                  active ? "bg-white/20" : "hover:bg-white/10"
                }`}
              >
                {link.icon}
                <span>{link.name}</span>
              </Link>
            );
          } else {
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => {
                  if (globalThis.innerWidth < 768) {
                    setSidebarOpen(false);
                  }
                }}
                className={`flex items-center justify-center rounded cursor-pointer w-12 h-12 mx-auto transition-all duration-200 ${
                  active ? "bg-white/20" : "hover:bg-white/10"
                }`}
              >
                <Tooltip text={link.name}>{link.icon}</Tooltip>
              </Link>
            );
          }
        })}
      </nav>
    </aside>
  );
}
