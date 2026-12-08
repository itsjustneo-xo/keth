import React, { useEffect, useMemo, useState } from "react";
import Select from "react-select";
import Tooltip from "./Tooltip";
import { X } from "lucide-react";

export type FilterState = {
  source: string[];
  impactSeverity: string[];
  likelihood: string[];
  residualRisk: string[];
};

type SecurityReport = {
  id: number;
  source: string;
  impact_severity: string;
  likelihood: string;
  residual_risk: string;
};

type FilterModalProps = {
  open: boolean;
  data: SecurityReport[];
  appliedFilters: FilterState;
  onApply: (filters: FilterState) => void;
  onClose: () => void;
};

const selectStyles = {
  control: (base: any) => ({
    ...base,
    minHeight: 24,
    borderRadius: 8,
    borderColor: "#D8E1F0",
    boxShadow: "none",
    "&:hover": {
      borderColor: "#243E7D",
    },
  }),
  placeholder: (base: any) => ({
    ...base,
    fontSize: 14,
    color: "#8A94A6",
  }),
  multiValue: (base: any) => ({
    ...base,
    backgroundColor: "#243E7D",
    borderRadius: 6,
  }),
  multiValueLabel: (base: any) => ({
    ...base,
    fontSize: 12,
    color: "white",
  }),
};

const FilterModal: React.FC<FilterModalProps> = ({
  open,
  data,
  appliedFilters,
  onApply,
  onClose,
}) => {
  const [filters, setFilters] = useState<FilterState>(appliedFilters);

  useEffect(() => {
    setFilters(appliedFilters);
  }, [appliedFilters, open]);

  const buildOptions = (values: string[]) =>
    [...new Set(values)].map((v) => ({ label: v, value: v }));

  const mapValue = (values: string[]) =>
    values.map((v) => ({ label: v, value: v }));

  const sourceOptions = useMemo(
    () => buildOptions(data.map((d) => d.source)),
    [data],
  );

  const impactSeverityOptions = useMemo(
    () => buildOptions(data.map((d) => d.impact_severity)),
    [data],
  );

  const likelihoodOptions = useMemo(
    () =>
      buildOptions(
        data
          .map((d) => d.likelihood)
          .filter((v) => v !== undefined && v !== null && v !== ""),
      ),
    [data],
  );

  const residualRiskOptions = useMemo(
    () =>
      buildOptions(
        data
          .map((d) => d.residual_risk)
          .filter((v) => v !== undefined && v !== null && v !== ""),
      ),
    [data],
  );

  const handleApply = () => {
    onApply(filters);
    onClose();
  };

  const handleReset = () => {
    const cleared: FilterState = {
      source: [],
      impactSeverity: [],
      likelihood: [],
      residualRisk: [],
    };
    setFilters(cleared);
    onApply(cleared);
    onClose();
  };

  return (
    <>
      {/* Overlay */}
      <div
        className={`fixed inset-0 z-40 ${open ? "bg-black/30 backdrop-blur-[2px]" : "bg-none pointer-events-none"} transition-all`}
        onClick={onClose}
      />

      {/* Drawer */}
      <div
        className={`fixed top-15 ${open ? "right-0" : "-right-full"} z-50 p-4 h-[calc(100vh-3.75rem)] w-full max-w-md bg-white shadow-xl flex flex-col transition-all`}
      >
        {/* Header */}
        <div className="p-4 border-b border-slate-200">
          <div className="flex justify-between items-start">
            <div>
              <h2 className="text-2xl font-semibold text-brand-blue">
                Filters
              </h2>
            </div>
            <Tooltip text="Close" classes="w-fit">
              <button
                onClick={onClose}
                className="text-slate-600 cursor-pointer"
              >
                <X size={24} />
              </button>
            </Tooltip>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 flex flex-col gap-4 overflow-y-auto p-4">
          <div>
            <label className="block mb-2 !font-semibold text-brand-blue">
              Activities
            </label>
            <Select
              isMulti
              isClearable
              styles={selectStyles}
              placeholder="All Sources"
              options={sourceOptions}
              value={mapValue(filters.source)}
              onChange={(opts) =>
                setFilters((f) => ({
                  ...f,
                  source: opts?.map((o) => o.value) ?? [],
                }))
              }
            />
          </div>

          <div>
            <label className="block mb-2 !font-semibold text-brand-blue">
              Impact/Severity
            </label>
            <Select
              isMulti
              isClearable
              styles={selectStyles}
              placeholder="All Severities"
              options={impactSeverityOptions}
              value={mapValue(filters.impactSeverity)}
              onChange={(opts) =>
                setFilters((f) => ({
                  ...f,
                  impactSeverity: opts?.map((o) => o.value) ?? [],
                }))
              }
            />
          </div>

          <div>
            <label className="block mb-2 !font-semibold text-brand-blue">
              Likelihood
            </label>
            <Select
              isMulti
              isClearable
              styles={selectStyles}
              placeholder="All Levels"
              options={likelihoodOptions}
              value={mapValue(filters.likelihood)}
              onChange={(opts) =>
                setFilters((f) => ({
                  ...f,
                  likelihood: opts?.map((o) => o.value) ?? [],
                }))
              }
            />
          </div>

          <div>
            <label className="block mb-2 !font-semibold text-brand-blue">
              Residual Risk
            </label>
            <Select
              isMulti
              isClearable
              styles={selectStyles}
              placeholder="All Risks"
              options={residualRiskOptions}
              value={mapValue(filters.residualRisk)}
              onChange={(opts) =>
                setFilters((f) => ({
                  ...f,
                  residualRisk: opts?.map((o) => o.value) ?? [],
                }))
              }
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-5 border-t flex gap-4">
          <button
            onClick={handleReset}
            className="flex-1 py-3 rounded border border-slate-400 !font-semibold text-slate-400"
          >
            RESET
          </button>
          <button
            onClick={handleApply}
            className="flex-1 py-3 rounded bg-brand-blue !font-semibold text-white"
          >
            APPLY
          </button>
        </div>
      </div>
    </>
  );
};

export default FilterModal;
