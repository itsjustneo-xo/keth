import React, { useState, useRef } from "react";
import { Paperclip, X } from "lucide-react";
import Select from "react-select";

import Infotip from "./Infotip";
import { customStyles, darkModeStyles } from "@/lib/styles";
import Tooltip from "./Tooltip";
import DatePicker from "./DatePicker";

interface DynamicFormInputProps {
  question: any;
  onResponseChange: (qid: number | string, value: any) => void;
  isDarkMode: any;
  error?: string;
  disabled?: boolean;
  bgColor?: "parent" | "child";
  uploadedFiles?: any[];
  onFileUpload?: (
    qid: string,
    files: FileList,
    isSingleUpload?: boolean,
  ) => void;
  onFileDelete?: (qid: string, filename: string) => void;
  onFileDownload?: (url: string, filename: string) => void;
  requestId?: string;
  tabName?: string;
  singleUpload?: boolean;
  required?: boolean;
  category?: string;
  onPendingFileRemove?: (qid: string, fileName: string) => void;
  fileError?: string;
  checked?: any;
}

const DynamicFormInput = ({
  question,
  onResponseChange,
  isDarkMode,
  error,
  disabled = false,
  bgColor = "child",
  uploadedFiles = [],
  onFileUpload,
  onFileDelete,
  onFileDownload,
  requestId,
  tabName,
  singleUpload = false,
  required = true,
  category = "",
  onPendingFileRemove,
  fileError,
  checked,
}: DynamicFormInputProps) => {
  const bgClass =
    bgColor === "parent"
      ? "bg-blue-100/50 dark:bg-[#0F214A] border-l-4 border-blue-600 dark:border-blue-400"
      : "bg-white dark:bg-[#0f172a] border border-gray-200 dark:border-[#334155]";

  const extractDisplayFilename = (fullPath: string) => {
    const parts = fullPath.split("/");
    const filenameWithTimestamp = parts[parts.length - 1];
    return filenameWithTimestamp.replace(/^\d+_/, "");
  };

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const getHelperText = (responseType: string) => {
    switch (responseType) {
      case "Text":
        return "Allowed: AZ-az-();:,";
      case "Dropdown":
      case "MultiselectDropdown":
        return "Select from available options";
      case "Radio":
        return "Choose one option";
      case "Date":
        return "Date format: dd-month-yyyy";
      case "Upload":
      case "Text_Upload":
        return "Allowed formats: pdf, ppt, pptx, doc, docx, xls, xlsx, jpg, jpeg, png, vsdx";
      default:
        return "Allowed: All characters";
    }
  };
  const inputClass = () =>
    `w-full px-3 py-2 text-[13px] rounded-md border focus:outline-none focus:border-blue-500 transition-all dark:text-white border-gray-300 dark:border-[#4b5563] ${
      disabled
        ? "cursor-not-allowed opacity-60 bg-gray-100 dark:bg-[#1f2937]"
        : "bg-white dark:bg-[#1e293b]"
    }`;

  const fileInputClass = () =>
    `w-full px-3 py-2 text-[13px] rounded-md border focus:outline-none focus:border-blue-500 file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:bg-blue-50 dark:file:bg-blue-900/20 file:text-brand-blue dark:file:text-blue-300 hover:file:bg-blue-100 dark:hover:file:bg-blue-900/30 dark:text-white ${
      disabled
        ? "cursor-not-allowed opacity-60 bg-gray-100 dark:bg-[#1f2937] border-gray-300 dark:border-[#4b5563] file:cursor-not-allowed"
        : "cursor-pointer bg-white dark:bg-[#1e293b] border-gray-300 dark:border-[#4b5563] file:cursor-pointer"
    }`;

  const renderFileList = (filenames: string[]) =>
    filenames.map((filename, index) => (
      <div
        key={index}
        id={`${question.qid}-${filename}`}
        className="flex items-center gap-2 p-2 bg-gray-50 dark:bg-[#1e293b] rounded border border-gray-200 dark:border-[#334155]"
      >
        <button
          type="button"
          onClick={() => {
            if (onFileDownload && requestId) {
              const url = `${process.env.NEXT_PUBLIC_BACKEND_URL || ""}/storage/serve-files/requestor/${requestId}/${filename}/`;
              onFileDownload(url, extractDisplayFilename(filename));
            }
          }}
          className="text-brand-blue dark:text-blue-400 cursor-pointer hover:underline text-sm truncate flex-1 text-left"
        >
          <span className="flex flex-row gap-1 items-center">
            <Paperclip className="h-4 w-4" />
            {extractDisplayFilename(filename)}
          </span>
        </button>
        {!disabled && (
          <button
            type="button"
            onClick={() => onFileDelete && onFileDelete(question.qid, filename)}
            className="text-brand-blue cursor-pointer font-bold p-1 rounded transition-all"
            title="Delete file"
          >
            <Tooltip text="Delete File">
              <X className="w-4 h-4" />
            </Tooltip>
          </button>
        )}
      </div>
    ));

  // const renderPendingUploads = () =>
  //   uploadedFiles
  //     .filter((f: any) => f.qid === question.qid)
  //     .map((file: any, idx: number) => (
  //       <div
  //         key={idx}
  //         className="text-xs text-gray-600 dark:text-gray-400 flex items-center gap-1 p-2 bg-blue-50 dark:bg-blue-900/10 rounded border border-blue-200 dark:border-blue-800"
  //       >
  //         <Paperclip className="h-3 w-3" />
  //         {file.files.name}
  //       </div>
  //     ));
  const renderPendingUploads = () =>
    uploadedFiles
      .filter((f: any) => f.qid === question.qid)
      .map((file: any, idx: number) => (
        <div
          key={idx}
          className="flex items-center justify-between gap-2 text-xs text-gray-600 dark:text-gray-400 p-2 bg-blue-50 dark:bg-blue-900/10 rounded border border-blue-200 dark:border-blue-800"
        >
          <span className="flex items-center gap-1 truncate">
            <Paperclip className="h-3 w-3" />
            {file?.files?.name || file?.name || "Unknown file"}
          </span>

          {!disabled && (
            <button
              type="button"
              onClick={() =>
                onPendingFileRemove &&
                onPendingFileRemove(question.qid, file.files.name)
              }
              className="text-red-500 hover:text-red-700 cursor-pointer"
              title="Cancel upload"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      ));

  const selectedFilesCount = uploadedFiles.filter(
    (f: any) => f.qid === question.qid,
  ).length;

  const renderInput = () => {
    switch (question.response_type) {
      case "Dropdown": {
        const dropdownOptions = question.response_value
          ? question.response_value
              .split("|")
              .map((opt: string) => ({ value: opt, label: opt }))
          : [];
        return (
          <>
            <Select
              options={dropdownOptions}
              value={
                dropdownOptions.find(
                  (opt: any) => opt.value === question.response,
                ) || null
              }
              onChange={(option: any) =>
                onResponseChange(question.qid, option?.value ?? "")
              }
              placeholder="Select an option"
              styles={isDarkMode ? darkModeStyles : customStyles}
              isDisabled={disabled}
              className="react-select-container"
              classNamePrefix="react-select"
              menuPortalTarget={
                typeof document !== "undefined" ? document.body : null
              }
              menuPosition="fixed"
              menuPlacement="auto"
            />
            <span className="helper-text">{getHelperText("Dropdown")}</span>
          </>
        );
      }

      case "MultiselectDropdown": {
        const multiselectOptions = question.response_value
          ? question.response_value
              .split("|")
              .map((opt: string) => ({ value: opt, label: opt }))
          : [];
        const selectedValues: string[] = Array.isArray(question.response)
          ? question.response
          : typeof question.response === "string"
            ? question.response.split("||").filter(Boolean)
            : [];
        const selectedOptions = multiselectOptions.filter((opt: any) =>
          selectedValues.includes(opt.value),
        );
        return (
          <>
            <Select
              options={multiselectOptions}
              value={selectedOptions}
              onChange={(options: any) => {
                const values = options
                  ? options.map((opt: any) => opt.value)
                  : [];
                onResponseChange(question.qid, values);
              }}
              placeholder="Select options"
              styles={isDarkMode ? darkModeStyles : customStyles}
              isMulti
              isDisabled={disabled}
              className="react-select-container"
              classNamePrefix="react-select"
              menuPortalTarget={
                typeof document !== "undefined" ? document.body : null
              }
              menuPosition="fixed"
              menuPlacement="auto"
            />
            <span className="helper-text">
              {getHelperText("MultiselectDropdown")}
            </span>
          </>
        );
      }

      case "Radio":
        return (
          <>
            <div className="flex gap-4 flex-wrap">
              {question.response_value
                ?.split("|")
                .map((option: string, i: number) => (
                  <label
                    key={i}
                    className={`flex items-center cursor-pointer px-6 py-2 bg-slate-50 dark:bg-[#1e293b] rounded-full border border-slate-200 dark:border-[#334155] ${
                      disabled ? "cursor-not-allowed opacity-60" : ""
                    }`}
                  >
                    <input
                      type="radio"
                      name={`response_${question.qid}`}
                      value={option}
                      checked={option === question.response}
                      onChange={(e) =>
                        onResponseChange(question.qid, e.target.value)
                      }
                      disabled={disabled}
                      className="mr-1.5! align-middle! accent-[#00338D] dark:accent-[#ADCBFB] cursor-pointer disabled:cursor-not-allowed"
                    />
                    <span className="text-xs font-bold uppercase tracking-wide dark:text-white">
                      {option}
                    </span>
                  </label>
                ))}
            </div>
            <span className="helper-text">{getHelperText("Radio")}</span>
          </>
        );

      case "Text":
        return (
          <>
            <input
              type="text"
              className={inputClass()}
              value={question.response ?? ""}
              onChange={(e) => onResponseChange(question.qid, e.target.value)}
              placeholder="Enter your response"
              disabled={disabled}
            />
            <span className="helper-text">{getHelperText("Text")}</span>
          </>
        );

      case "Date": {
        const dateValue = question.response
          ? new Date(question.response)
          : null;

        return (
          <>
            <DatePicker
              portalId="root-portal"
              value={dateValue}
              onChange={(date) => {
                if (date) {
                  const year = date.getFullYear();
                  const month = String(date.getMonth() + 1).padStart(2, "0");
                  const day = String(date.getDate()).padStart(2, "0");
                  onResponseChange(question.qid, `${year}-${month}-${day}`);
                } else {
                  onResponseChange(question.qid, null);
                }
              }}
              disabled={disabled}
            />
            <span className="helper-text">{getHelperText("Date")}</span>
          </>
        );
      }

      case "Upload": {
        const uploadedFileNames =
          question.filename?.split("||").filter(Boolean) ?? [];

        return (
          <div className="space-y-2">
            {renderFileList(uploadedFileNames)}
            <input
              ref={fileInputRef}
              type="file"
              id={`Upload${question.qid}`}
              className={fileInputClass()}
              onChange={(e) => {
                if (e.target.files && onFileUpload)
                  onFileUpload(question.qid, e.target.files, singleUpload);
              }}
              disabled={disabled}
              multiple={!singleUpload}
            />

            <span className="text-sm text-gray-600 dark:text-gray-300">
              {selectedFilesCount > 0
                ? `${selectedFilesCount} files selected`
                : ""}
            </span>

            {renderPendingUploads()}
            {fileError && (
              <div className="text-red-500 text-xs mt-1 font-semibold">
                {fileError}
              </div>
            )}
            <span className="helper-text">{getHelperText("Upload")}</span>
          </div>
        );
      }

      case "Text_Upload": {
        const uploadedTextFileNames =
          question.filename?.split("||").filter(Boolean) ?? [];
        const textValue = question.response ?? "";
        return (
          <div className="space-y-2">
            {renderFileList(uploadedTextFileNames)}
            <input
              type="file"
              ref={fileInputRef}
              id={`Text_Upload${question.qid}`}
              className={fileInputClass()}
              onChange={(e) => {
                if (e.target.files && onFileUpload) {
                  // const MAX_FILES = 5;

                  // const existingFiles = uploadedFiles.filter((f: any) => f.qid === question.qid);

                  // if (existingFiles.length + validFiles.length > MAX_FILES) {
                  //   alert(`You can upload maximum ${MAX_FILES} Excel files`);
                  //   return;
                  // }
                  onFileUpload(question.qid, e.target.files);
                }
              }}
              multiple
              disabled={disabled}
            />
            <span className="text-sm text-gray-600 dark:text-gray-300">
              {selectedFilesCount > 0
                ? `${selectedFilesCount} files selected`
                : ""}
            </span>
            {renderPendingUploads()}
            {fileError && (
              <div className="text-red-500 text-xs mt-1 font-semibold">
                {fileError}
              </div>
            )}
            <span className="helper-text">{getHelperText("Text_Upload")}</span>
            <input
              type="text"
              className={inputClass()}
              value={textValue}
              onChange={(e) => onResponseChange(question.qid, e.target.value)}
              placeholder="Enter comments"
              disabled={disabled}
            />
            <span className="helper-text">{getHelperText("Text")}</span>
          </div>
        );
      }

      default:
        return null;
    }
  };

  return (
    <div
      className={`p-4 mb-3 rounded-lg ${bgClass} ${disabled ? "relative" : ""}`}
    >
      {disabled && (
        <div className="absolute inset-0 bg-gray-200/30 dark:bg-gray-800/30 rounded-lg pointer-events-none z-0" />
      )}
      {category == "Security Certifications & Reports" ? (
        <div className="flex flex-col lg:flex-row gap-4 relative z-10">
          <div className="lg:w-2/3">
            <h6 className="text-[13px] font-bold text-gray-800 dark:text-gray-200 flex items-center gap-1">
              {question.question_name}
              {required && <span className="text-dot super text-lg">*</span>}
              {question.hint && <Infotip text={question.hint} />}
            </h6>
          </div>
          {checked && <div className="lg:w-1/3">{renderInput()}</div>}
        </div>
      ) : (
        <div className="flex flex-col lg:flex-row gap-4 relative z-10">
          <div className="lg:w-2/3">
            <h6 className="text-[13px] font-bold text-gray-800 dark:text-gray-200 flex items-center gap-1">
              {question.question_name}
              {required && <span className="text-dot super text-lg">*</span>}
              {question.hint && <Infotip text={question.hint} />}
            </h6>
          </div>
          <div className="lg:w-1/3">{renderInput()}</div>
        </div>
      )}
      {error && (
        <div className="text-red-500 text-xs mt-2 font-semibold relative z-10">
          {error}
        </div>
      )}
    </div>
  );
};

export default DynamicFormInput;
