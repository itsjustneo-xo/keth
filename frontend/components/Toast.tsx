import { useEffect, useState } from "react";

const toastStyles = {
  success: "bg-traffic-green text-white",
  error: "bg-traffic-red text-white",
  warning: "bg-traffic-yellow text-black",
  info: "bg-cobalt-blue text-white",
};

export default function Toast({
  type,
  message,
  onClose,
}: {
  type: "success" | "error" | "warning" | "info";
  message: string;
  onClose: () => void;
}) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(true);
    const timer = setTimeout(() => {
      setVisible(false);
      setTimeout(onClose, 500);
    }, 3000);

    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div
      className={`fixed bottom-5 left-1/2 -translate-x-1/2 ${toastStyles[type]} w-max max-w-lg px-4 py-2 rounded-lg shadow-md text-center font-medium transition-all ${
        visible ? "translate-y-0 opacity-100 z-99" : "translate-y-10 opacity-0"
      }`}
    >
      {message}
    </div>
  );
}
