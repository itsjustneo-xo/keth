const AlertStyles = {
  success: "bg-green-200/40 text-traffic-green border-traffic-green",
  error: "bg-red-900/40 text-traffic-red border-traffic-red",
  warning: "bg-yellow-200/40 text-traffic-yellow border-traffic-yellow",
  info: "bg-blue-200/40 text-brand-blue border-brand-blue",
};

export default function AlertDiv({
  type,
  message,
}: {
  type: "success" | "error" | "warning" | "info";
  message: string;
}) {
  return (
    <div
      className={`w-full border-1 rounded p-2 text-[13px] font-bold ${AlertStyles[type]}`}
    >
      {message}
    </div>
  );
}
