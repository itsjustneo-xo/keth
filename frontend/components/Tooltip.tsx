"use client";

import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";

export default function Tooltip({
  children,
  text,
  offsetX = 12,
  offsetY = 12,
  classes = "",
}: {
  children: React.ReactNode;
  text: string;
  offsetX?: number;
  offsetY?: number;
  classes?: string;
}) {
  const [mounted, setMounted] = useState(false);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [visible, setVisible] = useState(false);

  const tooltipRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const updatePosition = (e: React.MouseEvent) => {
    let x = e.clientX + offsetX;
    let y = e.clientY + offsetY;

    const tooltipEl = tooltipRef.current;

    if (tooltipEl) {
      const { offsetWidth: width, offsetHeight: height } = tooltipEl;
      const vw = window.innerWidth;
      const vh = window.innerHeight;

      if (x + width + 25 > vw) x = vw - width - 25;
      if (y + height + 25 > vh) y = vh - height - 75;
    }

    setPosition({ x, y });
  };

  return (
    <div
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onMouseMove={updatePosition}
      className={`relative ${classes}`}
    >
      {children}

      {mounted &&
        createPortal(
          <div
            ref={tooltipRef}
            className={`hidden lg:block fixed z-[9999] w-max max-w-md px-2 py-1 text-xs text-white bg-black dark:bg-neutral-200 dark:text-black rounded pointer-events-none transition-opacity duration-75 ${
              visible ? "opacity-100 scale-100" : "opacity-0 scale-95"
            }`}
            style={{
              left: position.x,
              top: position.y,
            }}
          >
            {text}
          </div>,
          document.body,
        )}
    </div>
  );
}
