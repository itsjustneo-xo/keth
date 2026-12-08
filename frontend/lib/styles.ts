
import type { StylesConfig, GroupBase } from 'react-select';

type Option = { label: string; value: string }

export const customStyles = {
  control: (provided: any, state: any) => ({
    ...provided,
    minHeight: "35px",
    minWidth: "120px",
    fontSize: "12.25px",
    borderColor: state.isFocused ? "#3b82f6" : "#e2e8f0",
    backgroundColor: "white",
    cursor: "pointer",
    boxShadow: state.isFocused ? "0 0 0 2px rgba(59, 130, 246, 0.2)" : "none",
    borderRadius: "12px",
    "&:hover": { borderColor: "#3b82f6" },
  }),
  menu: (provided: any) => ({
    ...provided,
    borderRadius: "12px",
    fontSize: "12.25px",
    cursor: "pointer",
    overflow: "hidden",
    boxShadow: "0 10px 25px rgba(0, 0, 0, 0.1)",
    zIndex: 9999,
  }),
  menuPortal: (base: any) => ({
    ...base,
    zIndex: 9999,
  }),
  option: (provided: any, state: any) => ({
    ...provided,
    fontSize: "12.25px",
    backgroundColor: state.isSelected ? "#eff6ff" : state.isFocused ? "#f8fafc" : "white",
    color: state.isSelected ? "#2563eb" : "#334155",
    cursor: "pointer",
    "&:active": { backgroundColor: "#eff6ff" },
    zIndex: 9999,
  }),
  singleValue: (provided: any) => ({ ...provided, color: "#334155" }),
  multiValue: (provided: any) => ({
    ...provided,
    backgroundColor: "#eff6ff",
    borderRadius: "6px",
  }),
  multiValueLabel: (provided: any) => ({
    ...provided,
    color: "#2563eb",
    fontSize: "12.25px",
    fontWeight: "600",
    paddingLeft: "8px",
  }),
  multiValueRemove: (provided: any) => ({
    ...provided,
    color: "#93c5fd",
    borderRadius: "0 6px 6px 0",
    "&:hover": {
      backgroundColor: "#eff6ff",
      color: "#1d4ed8",
    },
  }),
  placeholder: (provided: any) => ({ ...provided, color: "#94a3b8" }),
};

export const darkModeStyles = {
  control: (provided: any, state: any) => ({
    ...provided,
    minHeight: "35px",
    cursor: "pointer",
    borderColor: state.isFocused ? "#3b82f6" : "#334155",
    backgroundColor: "#1e293b",
    boxShadow: state.isFocused ? "0 0 0 2px rgba(59, 130, 246, 0.2)" : "none",
    borderRadius: "12px",
    "&:hover": { borderColor: "#3b82f6" },
  }),
  menu: (provided: any) => ({
    ...provided,
    backgroundColor: "#1e293b",
    cursor: "pointer",
    borderRadius: "12px",
    overflow: "hidden",
    boxShadow: "0 10px 25px rgba(0, 0, 0, 0.3)",
    border: "1px solid #334155",
    zIndex: 9999,
  }),
  menuPortal: (base: any) => ({
    ...base,
    zIndex: 9999,
  }),
  option: (provided: any, state: any) => ({
    ...provided,
    fontSize: "14px",
    backgroundColor: state.isSelected ? "#1e3a8a" : state.isFocused ? "#334155" : "#1e293b",
    color: state.isSelected ? "#60a5fa" : "#e2e8f0",
    cursor: "pointer",
    "&:active": { backgroundColor: "#1e3a8a" },
    zIndex: 9999,
  }),
  singleValue: (provided: any) => ({ ...provided, color: "#e2e8f0" }),
  multiValue: (provided: any) => ({
    ...provided,
    backgroundColor: "#00072D",
    borderRadius: "6px",
  }),
  multiValueLabel: (provided: any) => ({
    ...provided,
    color: "white",
    fontSize: "12.25px",
    fontWeight: "600",
    paddingLeft: "8px",
  }),
  multiValueRemove: (provided: any) => ({
    ...provided,
    color: "#white",
    borderRadius: "0 6px 6px 0",
    "&:hover": {
      backgroundColor: "#00072D",
      color: "white",
    },
  }),
  input: (provided: any) => ({ ...provided, color: "white" }),
  placeholder: (provided: any) => ({ ...provided, color: "#64748b" }),
};

export const labelClassName =
  "!block !text-[13px] !font-[700] !text-[#64748B] dark:!text-[#94A3B8] !mb-[8px] !tracking-[0.01em]";

export const customSelectStyles = (
  isDarkMode: boolean
): StylesConfig<Option, boolean, GroupBase<Option>> => ({

  control: (base: any, state: any) => ({
    ...base,
    minHeight: "44px",
    borderRadius: "10px",
    border: state.isFocused
      ? isDarkMode ? "1px solid #4783E0" : "1px solid #00338D"
      : isDarkMode ? "1px solid #334155" : "1px solid #E2E8F0",
    boxShadow: "none",
    backgroundColor: isDarkMode ? "#1E293B" : "white",
    fontSize: "13px",
    cursor: "pointer",
    transition: "all 0.2s ease",
    "&:hover": { borderColor: isDarkMode ? "#4783E0" : "#00338D" },
  }),
  indicatorSeparator: () => ({ display: "none" }),
  dropdownIndicator: (base: any) => ({
    ...base,
    color: "#94A3B8",
    "&:hover": { color: "#94A3B8" },
  }),
  clearIndicator: (base: any) => ({
    ...base,
    color: "#94A3B8",
    cursor: "pointer",
    "&:hover": { color: "#ef4444" },
  }),
  placeholder: (base: any) => ({
    ...base,
    color: "#94A3B8",
  }),
  menu: (base: any) => ({
    ...base,
    borderRadius: "12px",
    backgroundColor: isDarkMode ? "#1E293B" : "white",
    border: isDarkMode ? "1px solid #334155" : "1px solid #E2E8F0",
    boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.2)",
    zIndex: 100,
  }),
  input: (base: any) => ({
    ...base,
    color: isDarkMode ? "white" : "black",
  }),
  option: (base: any, state: any) => ({
    ...base,
    fontSize: "12px",
    backgroundColor: state.isSelected
      ? isDarkMode ? "#00338D" : "#EFF6FF"
      : state.isFocused
      ? isDarkMode ? "#334155" : "#F8FAFC"
      : "transparent",
    color: state.isSelected
      ? isDarkMode ? "white" : "#00338D"
      : isDarkMode ? "#F1F5F9" : "#1E293B",
    cursor: "pointer",
  }),
  multiValue: (base: any) => ({
    ...base,
    backgroundColor: isDarkMode ? "rgba(71, 131, 224, 0.2)" : "#EFF6FF",
    borderRadius: "6px",
    border: isDarkMode ? "1px solid #1E3A8A" : "1px solid #DBEAFE",
  }),
  multiValueLabel: (base: any) => ({
    ...base,
    color: isDarkMode ? "#60A5FA" : "#00338D",
    fontSize: "11px",
    fontWeight: "600",
  }),
  multiValueRemove: (base: any) => ({
    ...base,
    color: isDarkMode ? "#60A5FA" : "#00338D",
    "&:hover": {
      backgroundColor: "transparent",
      color: "#ef4444",
    },
  }),
});

export const tableDiv =
  "flex flex-col flex-1 min-h-[80vh] overflow-hidden bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl shadow-sm";

export const table =
  "min-w-full border-collapse table-auto w-full";

export const thead =
  "sticky top-0 z-30 border-b border-blue-100 dark:border-slate-700 backdrop-blur-sm bg-[#f2f8ff] dark:bg-slate-800";

export const th =
  "px-1 py-4 text-start font-bold tracking-wider text-[#2563eb] dark:text-[#adcbfb] text-[12px]";

export const tbody =
  "divide-y divide-gray-100 border border-gray-100 dark:divide-slate-700 dark:border-slate-700";

export const tr =
  "transition-colors hover:bg-gray-50 dark:hover:bg-slate-800"

export const td = 
  "px-1 py-3 align-middle text-[12px] text-start border-none wrap-break-word whitespace-normal text-slate-700 dark:text-slate-200"

export const modalDiv1 =
  "fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm"

export const modalDiv2 =
  "bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-[#1E293B] w-full max-w-[480px] mx-4 overflow-hidden flex flex-col shadow-2xl rounded-2xl"

  export const modalDiv3 =
  "bg-blue-50 dark:bg-blue-900/40 px-5 py-4 border-b border-blue-100 dark:border-blue-800 flex items-center justify-between"


  export const modalHeader =
  "text-[13px] font-bold text-[#00338D] dark:text-blue-400"


  export const modalCross =
  "text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"


  export const modalBody = "p-6 space-y-4"


  export const modalBodyDiv = "space-y-1.5"


  export const modalLabel =
  "text-[13px] font-bold text-slate-700 dark:text-slate-300 tracking-tight block"


  export const modalInput =
  "w-full min-h-[38px] px-3 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-[#0f172a] text-[13px] text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-400 focus:outline-none focus:border-[#00338D] dark:focus:border-blue-500 transition-all"

  export const modalDate = "w-full min-h-[38px] px-3 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-[#0f172a] text-[13px] text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-400 focus:outline-none focus:border-[#00338D] dark:focus:border-blue-500 transition-all cursor-pointer"

  export const modalTextArea = "w-full px-3 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-[#0f172a] text-[13px] text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-400 focus:outline-none focus:border-[#00338D] dark:focus:border-blue-500 transition-all resize-none"

  export const modalError = "text-red-500 text-[11px] font-semibold"

  export const modalFooterDiv = "pt-2 flex justify-end gap-3"

  export const modalFooterClose = "px-4 py-1.5 text-[13px] hover:-translate-y-0.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"

  export const modalFooterSubmit = "bg-submit-btn hover:-translate-y-0.5 flex gap-2 items-center text-white px-4 py-1.5 rounded-lg text-[13px] transition-all shadow-lg cursor-pointer"

