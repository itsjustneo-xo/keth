import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";

type DropdownOption = { value: string | number; label: string };

interface CustomDropdownProps {
  options: DropdownOption[];
  value: DropdownOption | null;             
  onChange: (opt: DropdownOption) => void;
  placeholder?: string;
  hasError?: boolean;
  disabled?: boolean;
}

export default function ModalDropdown({
  options,
  value,
  onChange,
  placeholder = "Select",
  hasError,
  disabled,
}: CustomDropdownProps) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const btnRef = useRef<HTMLButtonElement | null>(null);

  const safeOptions = useMemo(() => options ?? [], [options]);

  const resolvedValue = useMemo(() => {
    if (!value) return null;
    const match = safeOptions.find((o) => o.value === value.value);
    return match ?? value; 
  }, [safeOptions, value]);

  const selectedLabel = resolvedValue?.label ?? placeholder;

  const [menuPos, setMenuPos] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: 0,
  });

  const updateMenuPosition = () => {
    const rect = btnRef.current?.getBoundingClientRect();
    if (!rect) return;
    setMenuPos({
      top: rect.bottom + 8, 
      left: rect.left,
      width: rect.width,
    });
  };

  useEffect(() => {
    if (!open) return;
    updateMenuPosition();

    const onScrollOrResize = () => updateMenuPosition();
    window.addEventListener("scroll", onScrollOrResize, true); 
    window.addEventListener("resize", onScrollOrResize);

    return () => {
      window.removeEventListener("scroll", onScrollOrResize, true);
      window.removeEventListener("resize", onScrollOrResize);
    };
  }, [open]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      const target = e.target as Node;
      const portalMenu = document.querySelector("[data-dropdown-portal='true']");
      const clickedInsidePortal = portalMenu?.contains(target) ?? false;

      if (
        open &&
        wrapperRef.current &&
        !wrapperRef.current.contains(target) &&
        !clickedInsidePortal
      ) {
        setOpen(false);
        setActiveIndex(-1);
      }
    };

    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;

    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      setActiveIndex(-1);
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActiveIndex((i) => {
        const next = i < 0 ? 0 : Math.min(i + 1, safeOptions.length - 1);
        return next;
      });
      return;
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(true);
      setActiveIndex((i) => {
        const next = i < 0 ? safeOptions.length - 1 : Math.max(i - 1, 0);
        return next;
      });
      return;
    }

    if (e.key === "Enter") {
      e.preventDefault();
      if (open && activeIndex >= 0) {
        const opt = safeOptions[activeIndex];
        if (opt) {
          onChange(opt);
          setOpen(false);
          setActiveIndex(-1);
          btnRef.current?.focus();
        }
      } else {
        setOpen(true);
        setActiveIndex((i) => (i < 0 ? 0 : i));
      }
      return;
    }

    if (e.key === " ") {
      e.preventDefault();
      setOpen((v) => !v);
      if (!open) setActiveIndex((i) => (i < 0 ? 0 : i));
      return;
    }
  };

  const menu = open && !disabled ? (
    <div
      data-dropdown-portal="true"
      style={{
        position: "fixed",
        top: menuPos.top,
        left: menuPos.left,
        width: menuPos.width,
        zIndex: 9999,
      }}
      className={[
        "rounded-xl border border-slate-200 dark:border-slate-700",
        "bg-white dark:bg-slate-900 shadow-2xl overflow-hidden",
      ].join(" ")}
      role="listbox"
    >
      <div className="max-h-56 overflow-auto custom-scrollbar">
        {safeOptions.map((opt, idx) => {
          const isSelected = resolvedValue?.value === opt.value;
          const isActive = idx === activeIndex;

          return (
            <button
              key={String(opt.value)}
              type="button"
              role="option"
              aria-selected={isSelected}
              onMouseEnter={() => setActiveIndex(idx)}
              onClick={() => {
                onChange(opt);
                setOpen(false);
                setActiveIndex(-1);
                btnRef.current?.focus();
              }}
              className={[
                "w-full text-left px-4 py-2.5 text-sm transition-colors",
                isSelected
                  ? "bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 font-semibold"
                  : "text-slate-700 dark:text-slate-200",
                isActive && !isSelected ? "bg-slate-50 dark:bg-slate-800/60" : "",
                "hover:bg-slate-50 dark:hover:bg-slate-800/60",
              ].join(" ")}
            >
              {opt.label}
            </button>
          );
        })}

        {safeOptions.length === 0 && (
          <div className="px-4 py-3 text-xs font-semibold text-slate-500 dark:text-slate-400">
            No options available
          </div>
        )}
      </div>
    </div>
  ) : null;

  return (
    <div ref={wrapperRef} className="relative w-full">
      <button
        ref={btnRef}
        type="button"
        disabled={disabled}
        onClick={() => {
          if (disabled) return;
          setOpen((v) => !v);
          if (!open) {
            updateMenuPosition();
            setActiveIndex((i) => (i < 0 ? 0 : i));
          }
        }}
        onKeyDown={handleKeyDown}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={[
          "w-full flex items-center justify-between gap-3",
          "px-4 py-2.5 rounded-xl text-sm transition-all",
          "bg-white dark:bg-slate-800",
          "border",
          hasError
            ? "border-red-300 dark:border-red-800/60"
            : "border-slate-200 dark:border-slate-700",
          disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer",
          "text-slate-900 dark:text-white",
          "focus:outline-none focus:ring-2 focus:ring-blue-500/20",
        ].join(" ")}
      >
        <span
          className={[
            "truncate text-left",
            resolvedValue ? "text-slate-900 dark:text-white" : "text-slate-400",
          ].join(" ")}
        >
          {selectedLabel}
        </span>

        <ChevronDown
          className={[
            "w-4 h-4 shrink-0 transition-transform text-slate-400",
            open ? "rotate-180" : "rotate-0",
          ].join(" ")}
        />
      </button>

      {menu ? createPortal(menu, document.body) : null}
    </div>
  );
}