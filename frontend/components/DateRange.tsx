import { Calendar } from "lucide-react";
import DatePicker from "react-datepicker";
import React from "react";

const datePickerStyles = `
  .react-datepicker {
    font-family: inherit !important;
    border: 1px solid #e5e7eb !important;
    border-radius: 12px !important;
    box-shadow: 0 10px 25px rgba(0, 0, 0, 0.1) !important;
    overflow: hidden !important;
  }
  
  .dark .react-datepicker {
    background-color: #1f2937 !important;
    border-color: #374151 !important;
  }
  
  /* Header */
  .react-datepicker__header {
    background-color: #f9fafb !important;
    border-bottom: 1px solid #e5e7eb !important;
    padding: 16px 12px 12px !important;
    border-radius: 0 !important;
  }
  
  .dark .react-datepicker__header {
    background-color: #111827 !important;
    border-bottom-color: #374151 !important;
  }
  
  /* Current Month/Year */
  .react-datepicker__current-month {
    font-size: 15px !important;
    font-weight: 600 !important;
    color: #111827 !important;
  }
  
  .dark .react-datepicker__current-month {
    color: #f3f4f6 !important;
  }
  
  .react-datepicker__navigation {
    top: 18px !important;
    width: 32px !important;
    height: 32px !important;
    border-radius: 8px !important;
    transition: all 0.2s !important;
  }
  
  .react-datepicker__navigation:hover {
    background-color: #f3f4f6 !important;
  }
  
  .dark .react-datepicker__navigation:hover {
    background-color: #374151 !important;
  }
  
  .react-datepicker__navigation-icon::before {
    border-color: #6b7280 !important;
    border-width: 2px 2px 0 0 !important;
    width: 8px !important;
    height: 8px !important;
  }
  
  .dark .react-datepicker__navigation-icon::before {
    border-color: #9ca3af !important;
  }
  
  .react-datepicker__day-name {
    color: #6b7280 !important;
    font-size: 12px !important;
    font-weight: 600 !important;
    width: 40px !important;
    line-height: 40px !important;
  }
  
  .dark .react-datepicker__day-name {
    color: #9ca3af !important;
  }
  
  .react-datepicker__day {
    width: 40px !important;
    height: 40px !important;
    line-height: 40px !important;
    border-radius: 8px !important;
    font-size: 14px !important;
    color: #111827 !important;
    transition: all 0.15s ease !important;
  }
  
  .dark .react-datepicker__day {
    color: #f3f4f6 !important;
  }
  
  .react-datepicker__day:hover {
    background-color: #e0e7ff !important;
    border-radius: 8px !important;
  }
  
  .dark .react-datepicker__day:hover {
    background-color: #3730a3 !important;
  }
  
  .react-datepicker__day--selected,
  .react-datepicker__day--in-selecting-range,
  .react-datepicker__day--in-range {
    background-color: #6366f1 !important;
    color: white !important;
    font-weight: 500 !important;
  }
  
  .react-datepicker__day--selected:hover,
  .react-datepicker__day--in-selecting-range:hover,
  .react-datepicker__day--in-range:hover {
    background-color: #4f46e5 !important;
  }
  
  .react-datepicker__day--keyboard-selected {
    background-color: #818cf8 !important;
    color: white !important;
  }
  
  .react-datepicker__day--range-start,
  .react-datepicker__day--range-end {
    background-color: #4338ca !important;
    color: white !important;
    font-weight: 600 !important;
  }
  
  /* Outside Month Days */
  .react-datepicker__day--outside-month {
    color: #d1d5db !important;
  }
  
  .dark .react-datepicker__day--outside-month {
    color: #4b5563 !important;
  }
  
  /* Disabled Days */
  .react-datepicker__day--disabled {
    color: #d1d5db !important;
    cursor: not-allowed !important;
  }
  
  .dark .react-datepicker__day--disabled {
    color: #4b5563 !important;
  }
  
  /* Today */
  .react-datepicker__day--today {
    font-weight: 600 !important;
    border: 2px solid #6366f1 !important;
  }
  
  .dark .react-datepicker__day--today {
    border-color: #818cf8 !important;
  }
  
  .react-datepicker__triangle {
    display: none !important;
  }
`;

function DateRange({
    value,
    onChange,
}: {
    value: [Date | null, Date | null];
    onChange: (dates: [Date | null, Date | null]) => void;
}) {
    const [startDate, endDate] = value;

    const CustomInput = React.forwardRef(({ value, onClick, placeholder }: any, ref: any) => (
        <div 
            className="relative w-full h-11 px-3 flex items-center bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-xl cursor-pointer hover:border-slate-300 dark:hover:border-slate-500 transition-colors"
            onClick={onClick}
            ref={ref}
        >
            <input
                readOnly
                value={value}
                placeholder={placeholder}
                className="bg-transparent text-sm w-full outline-none text-slate-700 dark:text-slate-200 placeholder:text-slate-400 cursor-pointer"
            />
            <Calendar size={14} className="text-slate-400 ml-2" />
        </div>
    ));

    CustomInput.displayName = "DateInput";

    return (
        <div className="w-full">
            <style>{datePickerStyles}</style>
            <div className="flex items-center gap-2">
                <div className="flex-1">
                    <DatePicker
                        selected={startDate}
                        onChange={(date) => onChange([date, endDate])}
                        placeholderText="mm/dd/yyyy"
                        dateFormat="MM/dd/yyyy"
                        customInput={<CustomInput placeholder="mm/dd/yyyy" />}
                        showPopperArrow={false}
                    />
                </div>
                
                <span className="text-slate-300 text-lg px-1">-</span>
                
                <div className="flex-1">
                    <DatePicker
                        selected={endDate}
                        onChange={(date) => onChange([startDate, date])}
                        placeholderText="mm/dd/yyyy"
                        dateFormat="MM/dd/yyyy"
                        minDate={startDate || undefined}
                        customInput={<CustomInput placeholder="mm/dd/yyyy" />}
                        showPopperArrow={false}
                    />
                </div>
            </div>
        </div>
    );
}

export default DateRange;