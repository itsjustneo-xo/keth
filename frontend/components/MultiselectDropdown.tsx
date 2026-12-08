import { ChevronDown } from "@deemlol/next-icons";
import { useEffect, useRef, useState } from "react";

export interface Option {
  id: number | string;
  label: string;
}

interface Props {
  label?: string;
  options: Option[];
  preSelectedIds?: (number | string)[];
  onChange?: (selected: (number | string)[]) => void;
  showSearch?: boolean;
  disabled?: boolean;
}

export default function MultiSelect({
  options,
  preSelectedIds = [],
  onChange,
  disabled = false,
}: Props) {
  const [selectedIds, setSelectedIds] =
    useState<(number | string)[]>(preSelectedIds);

  const [searchTerm, setSearchTerm] = useState("");
  const [isOpen, setIsOpen] = useState(false);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (JSON.stringify(selectedIds) !== JSON.stringify(preSelectedIds)) {
      setSelectedIds(preSelectedIds);
    }
  }, [preSelectedIds]);

  useEffect(() => {
    if (disabled) {
      setIsOpen(false);
    }
  }, [disabled]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
        setSearchTerm("");
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const toggleSelection = (id: number | string) => {
    const updated = selectedIds.includes(id)
      ? selectedIds.filter((item) => item !== id)
      : [...selectedIds, id];

    setSelectedIds(updated);
    onChange?.(updated);

    setSearchTerm("");

    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  };

  const removeBadge = (id: number | string) => {
    const updated = selectedIds.filter((item) => item !== id);

    setSelectedIds(updated);
    onChange?.(updated);
  };

  const filteredOptions = options.filter((option) => {
    if (selectedIds.includes(option.id)) {
      return false;
    }

    return option.label.toLowerCase().includes(searchTerm.toLowerCase());
  });

  return (
    <div
      className="relative"
      ref={dropdownRef}
      tabIndex={-1}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setIsOpen(false);
          setSearchTerm("");
        }
      }}
    >
      <div
        onClick={() => {
          if (!disabled) {
            setIsOpen(true);
            inputRef.current?.focus();
          }
        }}
        className={`mt-1 min-h-[42px] w-full border rounded-lg px-3 py-2 flex flex-wrap items-center gap-1 cursor-text bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700
        ${
          disabled
            ? "cursor-not-allowed bg-slate-100 dark:bg-slate-800 opacity-70"
            : ""
        }`}
      >
        {selectedIds.map((id) => {
          const opt = options.find((o) => o.id === id);

          return (
            <span
              key={id}
              className="inline-flex items-center gap-1 bg-blue-100 dark:bg-slate-800 text-brand-blue dark:text-slate-200 border border-blue-200 dark:border-slate-700 px-2 py-0.5 rounded-full text-xs"
            >
              {opt?.label}

              {!disabled && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeBadge(id);
                  }}
                  className="font-bold hover:text-red-500"
                >
                  ×
                </button>
              )}
            </span>
          );
        })}

        <input
          ref={inputRef}
          disabled={disabled}
          value={searchTerm}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            setIsOpen(true);
          }}
          placeholder={selectedIds.length === 0 ? "Type to search..." : ""}
          className="flex-1 min-w-[120px] bg-transparent outline-none text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
        />

        <ChevronDown
          className={`size-4 shrink-0 text-slate-500 transition-transform ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </div>

      {isOpen && !disabled && (
        <div className="absolute z-20 mt-1 w-full max-h-60 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg">
          {filteredOptions.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => toggleSelection(option.id)}
              className="block w-full px-3 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {option.label}
            </button>
          ))}

          {filteredOptions.length === 0 && (
            <div className="px-3 py-2 text-sm text-slate-400 dark:text-slate-500">
              No options found
            </div>
          )}
        </div>
      )}
    </div>
  );
}
