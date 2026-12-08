import React, { useState, useEffect } from "react";

interface InfoGridProps {
  rows: [string, any][];
  columnClass?: string;
}

export default function InfoGrid({ rows }: InfoGridProps) {
  const [isMd, setIsMd] = useState(false);
  const [expanded, setExpanded] = useState<{ [key: number]: boolean }>({});

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mql = window.matchMedia("(min-width: 768px)");
    const handler = (e: MediaQueryListEvent) => setIsMd(e.matches);
    mql.addEventListener("change", handler);
    setIsMd(mql.matches);
    return () => mql.removeEventListener("change", handler);
  }, []);

  const pairsPerRow = isMd ? 2 : 1;
  const itemsPerColumn = Math.ceil(rows.length / pairsPerRow);
  const templateCols = Array(pairsPerRow).fill("auto 1fr").join(" ");

  return (
    <div className="w-full overflow-auto">
      <div className="grid w-full" style={{ gridTemplateColumns: templateCols }}>
        {rows.map(([label, value], idx) => {
          const colIdx = Math.floor(idx / itemsPerColumn);
          const rowIdx = idx % itemsPerColumn;
          const bgClass = rowIdx % 2 === 0 ? "bg-gray-50 dark:bg-neutral-700" : "bg-white dark:bg-neutral-800";
          const labelCol = colIdx * 2 + 1;
          const valueCol = colIdx * 2 + 2;

          const stringValue = typeof value === "string" ? value : String(value);
          const isLong = stringValue.length > 50;
          const isExpanded = expanded[idx];

          return (
            <React.Fragment key={idx}>
              <div className={`p-2 font-bold min-w-0 ${bgClass}`} style={{ gridColumn: labelCol, gridRow: rowIdx + 1 }}>
                {label}:
              </div>
              <div className={`p-2 break-words min-w-0 ${bgClass}`} style={{ gridColumn: valueCol, gridRow: rowIdx + 1 }}>
                {isLong && !isExpanded ? (
                  <>
                    {stringValue.slice(0, 200)}...
                    <button
                      onClick={() => setExpanded((prev) => ({ ...prev, [idx]: true }))}
                      className="text-blue-600 dark:text-neutral-600 ml-2 underline cursor-pointer text-xs"
                    >
                      See more
                    </button>
                  </>
                ) : (
                  <>
                    {stringValue || "-"}
                    {isLong && (
                      <button
                        onClick={() => setExpanded((prev) => ({ ...prev, [idx]: false }))}
                        className="text-neutral-600 dark:text-blue-300 ml-2 underline cursor-pointer text-xs"
                      >
                        See less
                      </button>
                    )}
                  </>
                )}
              </div>
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}
