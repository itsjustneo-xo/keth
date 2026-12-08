import { ChevronDown } from "@deemlol/next-icons";
import { useEffect, useRef, useState } from "react";

export interface Option {
  id: number | string;
  label: string;
}

interface Props {
  options: Option[];
  selectedId?: number | string;
  onChange?: (selected: number | string | null) => void;
  showSearch?: boolean;
}

export default function SingleSelect({
  options,
  selectedId,
  onChange,
  showSearch = true,
}: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [internalSelectedId, setInternalSelectedId] = useState<any>(
    selectedId ?? null,
  );

  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (selectedId !== undefined) {
      setInternalSelectedId(selectedId);
    }
  }, [selectedId]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        isOpen &&
        containerRef.current &&
        !containerRef.current.contains(target)
      ) {
        setIsOpen(false);
        setSearchTerm("");
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [isOpen]);

  const handleSelect = (id: number | string) => {
    setInternalSelectedId(id);
    onChange?.(id);
    setSearchTerm("");
    setIsOpen(false);
  };

  const selectedOption = options.find((o) => o.id === internalSelectedId);
  const filteredOptions = options.filter((opt) =>
    opt.label?.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        type="button"
        className="cursor-pointer mt-1 flex justify-between items-center w-full text-[13px] rounded-md p-2 focus:outline-none focus:border-blue-500 bg-white dark:bg-neutral-800 dark:text-white"
        onClick={() => setIsOpen((prev) => !prev)}
      >
        <span
          className={
            selectedOption
              ? "truncate"
              : "text-neutral-500 dark:text-neutral-400"
          }
        >
          {selectedOption?.label || "Select an option"}
        </span>
        <ChevronDown
          className={`size-4 transition-all ${isOpen ? "rotate-180" : ""}`}
        />
      </button>

      {isOpen && (
        <div className="absolute z-10 text-[13px] mt-1 w-full max-h-40 overflow-y-auto flex flex-col gap-1 rounded-md p-2 bg-white dark:bg-neutral-800 dark:text-white shadow-lg">
          {showSearch && (
            <input
              type="text"
              placeholder="Search"
              className="mb-2 rounded-md p-2 focus:outline-none focus:border-blue-500 bg-neutral-100 dark:bg-neutral-700 dark:text-white"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          )}

          {filteredOptions.map((option) => {
            const isSelected = internalSelectedId === option.id;
            return (
              <button
                type="button"
                key={option.id}
                className={`text-left cursor-pointer px-3 py-1 transition-all ${
                  isSelected
                    ? "bg-brand-blue text-white"
                    : "hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-800 dark:text-gray-300"
                }`}
                onClick={() => handleSelect(option.id)}
              >
                {option.label}
              </button>
            );
          })}

          {filteredOptions.length === 0 && (
            <p className="text-[13px] text-gray-400">No options found</p>
          )}
        </div>
      )}
    </div>
  );
}
