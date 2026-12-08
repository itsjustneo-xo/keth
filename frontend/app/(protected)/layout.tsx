"use client";

import { useState } from "react";
import Header from "@/components/Header";
import Sidebar from "@/components/Sidebar";
import Footer from "@/components/Footer";
import RoleGuard from "@/components/RoleGuard";

export default function TrackingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  return (
    <>
      <RoleGuard />
      <Header sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />
      <Sidebar sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />
      {sidebarOpen && (
        <div
          className="fixed inset-0 top-16 z-20 bg-black/40 md:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}
      <main
        suppressHydrationWarning
        className={`flex-1 min-h-screen pt-16 flex flex-col transition-all duration-300 ease-in-out ${
          sidebarOpen ? "md:pl-64" : "md:pl-16"
        }`}
      >
        <div className="flex-1 p-4 md:p-6">{children}</div>
        <Footer />
      </main>
    </>
  );
}
