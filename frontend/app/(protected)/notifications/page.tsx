"use client";

import Header from "@/components/Header";

const notifications = ["Task assigned to you", "Project updated"];

export default function NotificationsPage() {
  return (
    <>
      <Header />

      <div className="pt-10 px-8">
        <h2 className="page-title mb-6">Notifications</h2>

        {notifications.map((n, i) => (
          <div key={i} className="card mb-3">
            {n}
          </div>
        ))}
      </div>
    </>
  );
}
