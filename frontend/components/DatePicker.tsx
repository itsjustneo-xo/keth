import { ChevronDown, CalendarDays } from "lucide-react";
import ReactDatePicker, {
  ReactDatePickerCustomHeaderProps,
} from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import React from "react";

interface DatePickerProps {
  value: Date | null;
  onChange: (date: Date | null) => void;
  placeholder?: string;
  disabled?: boolean;
  error?: boolean;
  portalId?: string;
}

function DatePicker({
  value,
  onChange,
  placeholder = "dd-month-yyyy",
  disabled = false,
  error = false,
  portalId,
}: DatePickerProps) {
  const [isOpen, setIsOpen] = React.useState(false);

  const CustomHeader = ({
    date,
    changeYear,
    changeMonth,
    decreaseMonth,
    increaseMonth,
  }: ReactDatePickerCustomHeaderProps) => {
    const [showYear, setShowYear] = React.useState(false);
    const [showMonth, setShowMonth] = React.useState(false);

    const years = Array.from({ length: 70 }, (_, i) => 1990 + i);
    const months = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ];

    const yearRef = React.useRef<HTMLDivElement | null>(null);

    React.useEffect(() => {
      if (showYear && yearRef.current) {
        const selectedIndex = years.findIndex((y) => y === date.getFullYear());

        const itemHeight = 36; // approx height of row
        yearRef.current.scrollTop = selectedIndex * itemHeight;
      }
    }, [showYear, date]);

    return (
      <div className="flex items-center justify-between px-4 py-3 bg-brand-default text-white rounded-t-xl">
        {/* LEFT ARROW */}
        <button
          onClick={decreaseMonth}
          className="p-2 rounded-lg hover:bg-white/20 text-lg transition"
        >
          ‹
        </button>

        {/* CENTER */}
        <div className="flex items-center gap-3">
          {/* MONTH */}
          <div className="relative">
            <button
              onClick={() => {
                setShowMonth(!showMonth);
                setShowYear(false);
              }}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-white/30 bg-white/10 hover:bg-white/20 text-sm font-semibold"
            >
              {months[date.getMonth()]}
              <ChevronDown className="w-3 h-3 ml-1" />
            </button>

            {showMonth && (
              <div className="absolute left-0 top-full mt-2 w-36 max-h-48 overflow-y-auto hide-scrollbar bg-white border border-gray-300 rounded-xl shadow-2xl z-[99999] text-black">
                {months.map((m, i) => (
                  <div
                    key={i}
                    onClick={() => {
                      changeMonth(i);
                      setShowMonth(false);
                    }}
                    className="px-3 py-2 text-sm cursor-pointer hover:bg-blue-100"
                  >
                    {m}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* YEAR */}
          <div className="relative">
            <button
              onClick={() => {
                setShowYear(!showYear);
                setShowMonth(false);
              }}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-white/30 bg-white/10 hover:bg-white/20 text-sm font-semibold"
            >
              {/* {date.getFullYear()} <span className="text-xs">▼</span> */}
              {date.getFullYear()}
              <ChevronDown className="w-3 h-3 ml-1" />
            </button>

            {showYear && (
              <div
                ref={yearRef}
                className="absolute left-0 top-full mt-2 w-36 max-h-48 overflow-y-auto bg-white border border-gray-300 rounded-xl shadow-2xl z-[99999] text-black hide-scrollbar"
              >
                {years.map((y) => (
                  <div
                    key={y}
                    onClick={() => {
                      changeYear(y);
                      setShowYear(false);
                    }}
                    className={`px-4 py-2 text-sm cursor-pointer transition
                      ${date.getFullYear() === y ? "bg-brand-default text-white" : "text-gray-800 hover:bg-gray-100"}`}
                  >
                    {y}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT ARROW */}
        <button
          onClick={increaseMonth}
          className="p-2 rounded-lg hover:bg-white/20 text-lg transition"
        >
          ›
        </button>
      </div>
    );
  };
  // Custom Input
  const CustomInput = React.forwardRef(
    ({ value, onClick, placeholder }: any, ref: any) => (
      <div className="relative w-full" ref={ref}>
        <input
          readOnly
          value={value}
          placeholder="dd-month-yyyy"
          disabled={disabled}
          // onClick={disabled ? undefined : onClick}
          onClick={() => {
            if (disabled) return;
            setIsOpen((prev) => !prev); // toggle
          }}
          className={`w-full min-h-[46px] pl-4 pr-16 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-[13px] outline-none cursor-pointer transition-all
          focus:border-[#00338D] dark:focus:border-[#4783E0]
          ${error ? "border-red-500" : ""}
          ${value ? "text-[#00338D] dark:text-[#4783E0] font-semibold" : "text-slate-400"}
          ${disabled ? "opacity-60 cursor-not-allowed" : ""}`}
        />

        <CalendarDays className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4 pointer-events-none" />
      </div>
    ),
  );

  CustomInput.displayName = "DateInput";

  return (
    <div className="relative w-full">
      {/* Calendar Size Styling */}

      <style>{`
       .react-datepicker {
         overflow: visible !important;
        }

        .react-datepicker__header {
          background-color: #00338D !important;
          border-bottom: none !important;
          padding: 0 !important;
          overflow: visible !important;
        }

        
        .react-datepicker-popper {
          overflow: visible !important;
          z-index: 9999 !important;
        }

        .react-datepicker__day-names {
          background: white !important;
          padding: 10px 0 !important;
        }

        .react-datepicker__month {
          margin-top: 8px !important;
        }
          
        .hide-scrollbar::-webkit-scrollbar {
          display: none;
        }

        .hide-scrollbar {
          -ms-overflow-style: none;  /* IE and Edge */
          scrollbar-width: none;     /* Firefox */
        }

      `}</style>

      <ReactDatePicker
        selected={value}
        // onChange={onChange}

        onChange={(date) => {
          onChange(date);
          setIsOpen(false); //close after select
        }}
        open={isOpen}
        dateFormat="dd-MMMM-yyyy"
        customInput={<CustomInput placeholder={placeholder} />}
        showPopperArrow={false}
        disabled={disabled}
        // onCalendarClose={onClose}

        onClickOutside={() => setIsOpen(false)}
        // onCalendarClose={() => setIsOpen(false)}
        onSelect={() => setIsOpen(false)}
        portalId={portalId ?? ""}
        popperPlacement="bottom-start"
        popperClassName="datepicker-popper"
        renderCustomHeader={(props) => <CustomHeader {...props} />}
      />
    </div>
  );
}

export default DatePicker;
