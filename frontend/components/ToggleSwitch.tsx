import Tooltip from "./Tooltip";

interface ToggleSwitchProps {
  name: string;
  label: string;
  checked: boolean;
  required?: boolean;
  onChange: (name: string, value: boolean) => void;
}

const ToggleSwitch: React.FC<ToggleSwitchProps> = ({
  name,
  label,
  checked,
  required,
  onChange,
}) => {
  return (
    <div className="flex items-center border-1 px-2 py-1.5 border-gray-300 rounded-md shadow-sm   gap-3">
      <label className="text-[13px] font-medium text-neutral-700 dark:text-gray-300">
        {label}
        {required ? <span className="text-red-700 ml-1">*</span> : <></>}
      </label>
      <Tooltip text={label}>
        <button
          type="button"
          onClick={() => onChange(name, !checked)}
          className={`relative inline-flex cursor-pointer h-6 w-11 items-center rounded-full transition-colors ${
            checked ? "bg-brand-blue" : "bg-gray-300 dark:bg-neutral-600"
          }`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
              checked ? "translate-x-6" : "translate-x-1"
            }`}
          />
        </button>
      </Tooltip>
    </div>
  );
};

export default ToggleSwitch;
