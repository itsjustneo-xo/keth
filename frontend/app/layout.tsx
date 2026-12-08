import "./globals.css";
import { Providers } from "./providers";
import { Toaster } from "react-hot-toast";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "/keth";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="w-full h-full" suppressHydrationWarning>
      <head>
        <meta charSet="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <meta name="theme-color" content="#1E49E2" />
        <meta name="description" content="Kool Enterprise Task Hub" />
        <link rel="icon" href={`${basePath}/favicon.ico`} />
        <title>KETH</title>
      </head>
      {/* Applied font-inter as a standard Tailwind class */}
      <body className="w-full h-full font-inter">
        <Providers>
          {children}
          <Toaster
            position="top-right"
            gutter={12}
            toastOptions={{
              duration: 4000,
              style: {
                background: "rgba(30, 30, 30, 0.85)",
                color: "#fff",
                backdropFilter: "blur(10px)",
                WebkitBackdropFilter: "blur(10px)",
                borderRadius: "12px",
                padding: "12px 16px",
                boxShadow: "0 8px 30px rgba(0, 0, 0, 0.35)",
                fontSize: "14px",
                fontWeight: 500,
              },

              success: {
                style: {
                  background: "linear-gradient(135deg, #22c55e, #16a34a)",
                  color: "#fff",
                },
                iconTheme: {
                  primary: "#fff",
                  secondary: "#16a34a",
                },
              },

              error: {
                style: {
                  background: "linear-gradient(135deg, #ef4444, #b91c1c)",
                  color: "#fff",
                },
                iconTheme: {
                  primary: "#fff",
                  secondary: "#b91c1c",
                },
              },

              loading: {
                style: {
                  background: "#0f172a",
                  color: "#e5e7eb",
                },
              },
            }}
          />
        </Providers>
      </body>
    </html>
  );
}
