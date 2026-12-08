import { Download, Eye } from "@deemlol/next-icons";
import Link from "next/link";
import React from "react";
import Tooltip from "./Tooltip";

interface ItemListProps {
  title: string;
  items: any[];
  nameKey: string;
  urlKey: string;
}

export default function ItemList({
  title,
  items,
  nameKey,
  urlKey,
}: ItemListProps) {
  const handleDocumentDownload = async (item: any) => {
    const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL;
    try {
      const response = await fetch(`${backendUrl}/${urlKey}/${item.id}/`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("access_token")}`,
        },
      });

      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = item[nameKey] || "document";
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      } else {
        console.error("Failed to download document");
      }
    } catch (e) {
      console.error("Document download error:", e);
    }
  };

  if (!items || items.length === 0) {
    return (
      <div className="w-full mt-2">
        <p className="text-[13px] font-bold mb-1 pl-3 text-black dark:text-white">
          {title}
        </p>
        <div className="text-[13px] text-gray-500 dark:text-gray-400 p-4 text-center">
          No items found
        </div>
      </div>
    );
  }

  return (
    <div className="w-full mt-2">
      <h3 className="text-[13px] font-bold mb-1 pl-3 text-black dark:text-white">
        {title}
      </h3>
      <div className="w-full overflow-auto">
        <div className="grid grid-cols-1 md:grid-cols-1 lg:grid-cols-2">
          {items.map((item, idx) => {
            const bgClass =
              Math.floor(idx / 2) % 2 === 0
                ? "bg-gray-50 dark:bg-neutral-700"
                : "bg-white dark:bg-neutral-800";

            return (
              <div
                key={idx}
                className={`flex gap-2 items-center py-2 px-3 ${idx % 2 != 0 ? "lg:pl-7" : ""} ${bgClass}`}
              >
                <span className="break-words text-black dark:text-white">
                  {item[nameKey]}
                </span>
                {urlKey.startsWith("documents") ? (
                  <Tooltip
                    text={`Download ${title.slice(0, title.length - 1)}`}
                  >
                    <button
                      onClick={() => handleDocumentDownload(item)}
                      className="py-1 px-1 flex items-center gap-1 text-brand-blue dark:text-blue-300 hover:bg-neutral-200 dark:hover:bg-neutral-600 rounded-sm cursor-pointer font-medium"
                    >
                      <Download size={16} />
                    </button>
                  </Tooltip>
                ) : (
                  <Tooltip text={`View ${title.slice(0, title.length - 1)}`}>
                    <Link
                      href={`/${urlKey}/${item.id}`}
                      className="py-1 px-1 flex items-center gap-1 text-brand-blue dark:text-blue-300 hover:bg-neutral-200 dark:hover:bg-neutral-600 rounded-sm cursor-pointer font-medium"
                    >
                      <Eye size={16} />
                    </Link>
                  </Tooltip>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
