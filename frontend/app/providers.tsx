// "use client";
// import { ThemeProvider } from "next-themes";

// export function Providers({ children }: { children: React.ReactNode }) {
//     return (
//         <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
//             {children}
//         </ThemeProvider>
//     );
// }

"use client";

import { ThemeProvider } from "next-themes";
import { RoleProvider } from "@/lib/RoleContext";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <RoleProvider>
        {children}
      </RoleProvider>
    </ThemeProvider>
  );
}
