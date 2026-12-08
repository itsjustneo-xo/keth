"use client";

import { ArrowLeft, ChevronRight } from "@deemlol/next-icons";
import Link from "next/link";
import { useRouter } from "next/navigation";

type BreadcrumbItem = {
  label: string;
  href?: string;
};

export default function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  const router = useRouter();
  const previousItem = items[items.length - 2];

  const handleBack = () => {
    if (items.length > 1) {
      const prev = items[items.length - 2];

      if (prev?.href) {
        router.push(prev.href);
        return;
      }
    }

    router.push("/");
  };

  return (
    <div className="w-full">
      <div className="glass-card-view flex items-center justify-between border-l-[6px] border-l-brand-default rounded px-4 py-2 shadow-sm">
        <div className="flex items-center gap-3">
          {/* Back Button */}
          <button
            suppressHydrationWarning
            onClick={handleBack}
            className="h-8 w-8 flex items-center justify-center rounded dark:border-neutral-700 hover:bg-gray-100 dark:hover:bg-neutral-800 transition cursor-pointer"
          >
            <ArrowLeft className="size-4 text-gray-700 dark:text-gray-300" />
          </button>

          {/* Divider */}
          <div className="h-5 w-[1px] bg-gray-300 dark:bg-neutral-700" />

          {/* Breadcrumb */}
          <div className="flex items-center text-sm">
            {items.map((item, index) => {
              const isLast = index === items.length - 1;

              return (
                <div key={index} className="flex items-center">
                  {/*Normal links */}
                  {item.href && !isLast ? (
                    <Link
                      href={item.href}
                      className="px-2 py-1 rounded text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-neutral-800 transition"
                    >
                      {item.label}
                    </Link>
                  ) : (
                    /* FINAL BUTTON */
                    <span className="ml-2 px-4 py-1 rounded text-sm font-semibold bg-brand-default text-white shadow-md">
                      {item.label}
                    </span>
                  )}

                  {/* Separator */}
                  {!isLast && (
                    <ChevronRight className="mx-2 text-gray-400 size-4" />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
