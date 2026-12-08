// "use client";

// import { canAccessPath } from "@/lib/rbac";
// import { useRole } from "@/lib/RoleContext";
// import { usePathname, useRouter } from "next/navigation";
// import { useEffect } from "react";

// export default function RoleGuard({ children }: { children: React.ReactNode }) {
//   const pathname = usePathname();
//   const router = useRouter();
//   // const { role } = useRole();
//   const { role } = useRole();

//   useEffect(() => {
//     if (!canAccessPath(role, pathname)) {
//       router.replace("/dashboard");
//     }
//   }, [pathname, role, router]);

//   if (!canAccessPath(role, pathname)) {
//     return (
//       <div className="p-8 text-center text-sm text-slate-600">
//         Redirecting based on your role permissions...
//       </div>
//     );
//   }

//   return <>{children}</>;
// }


"use client";

import { canAccessPath } from "@/lib/rbac";
import { useRole } from "@/lib/RoleContext";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

export default function RoleGuard() {
  const pathname = usePathname();
  const router = useRouter();
  const { role, isReady } = useRole();

  useEffect(() => {
    if (
      isReady &&
      !canAccessPath(role, pathname)
    ) {
      router.replace("/dashboard");
    }
  }, [pathname, role, isReady, router]);

  return null;
}