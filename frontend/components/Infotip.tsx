import { FC, useRef, useState } from "react";
import InfoIcon from "@mui/icons-material/Info";

interface InfoProps {
  text: string;
}

const Infotip: FC<InfoProps> = ({ text }) => {
  const iconRef = useRef<HTMLDivElement>(null);
  const [direction, setDirection] = useState<"up" | "down">("down");
  const [visible, setVisible] = useState(false);

  const handleMouseEnter = () => {
    if (iconRef.current) {
      const rect = iconRef.current.getBoundingClientRect();
      const spaceAbove = rect.top;
      const spaceBelow = window.innerHeight - rect.bottom;

      setDirection(spaceAbove > 100 ? "up" : "down");
    }
    setVisible(true);
  };

  const handleMouseLeave = () => {
    setVisible(false);
  };

  const isUp = direction === "up";

  return (
    <div
      ref={iconRef}
      className="relative inline-block"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <InfoIcon
        className="text-brand-blue dark:text-blue-300 ml-0.5"
        fontSize="inherit"
      />
      {visible && (
        <div
          className={`absolute z-50 left-1/2 transform -translate-x-1/2 ${
            isUp ? "bottom-full mb-2" : "top-full mt-2"
          }`}
        >
          <div className="relative bg-neutral-900 dark:bg-black text-white text-[11px] font-medium rounded px-4 py-1 w-max max-w-[210px]">
            {text}
            <div
              className={`absolute left-1/2 transform -translate-x-1/2 ${
                isUp
                  ? "top-full border-t-neutral-900 dark:border-t-black"
                  : "bottom-full border-b-neutral-900 dark:border-b-black"
              } w-0 h-0 border-l-6 border-r-6 ${
                isUp
                  ? "border-t-6 border-l-transparent border-r-transparent"
                  : "border-b-6 border-l-transparent border-r-transparent"
              }`}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default Infotip;
