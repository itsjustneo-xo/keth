import React from "react";
import {
  Bell,
  CalendarCheck,
  Check,
  CheckCircle2,
  Circle,
  CircleCheck,
  CircleDot,
  Info,
  MessageCircle,
  Settings,
  TriangleAlert,
  X,
  Calendar,
  User,
} from "lucide-react";

type IconName =
  | "bell"
  | "calendar-check"
  | "calendar"
  | "message-circle"
  | "check"
  | "check-circle"
  | "circle"
  | "circle-check"
  | "circle-dot"
  | "x"
  | "alert-triangle"
  | "info"
  | "user"
  | "settings";

/** Map your string names (from JSON) to lucide icon components */
export const ICONS: Record<IconName, React.ComponentType<React.SVGProps<SVGSVGElement>>> = {
  bell: Bell,
  "calendar-check": CalendarCheck,
  calendar: Calendar,
  "message-circle": MessageCircle,
  check: Check,
  "check-circle": CheckCircle2,
  circle: Circle,
  "circle-check": CircleCheck,
  "circle-dot": CircleDot,
  x: X,
  "alert-triangle": TriangleAlert,
  info: Info,
  user: User,
  settings: Settings,
};

/** Safe resolver: returns a component or a fallback icon */
export function getIconComponent(name?: string) {
  if (!name) return Circle; // default fallback
  const key = name as IconName;
  return (ICONS[key] ?? Circle) as React.ComponentType<React.SVGProps<SVGSVGElement>>;
}

/** Convenience wrapper */
export function DynamicIcon({
  name,
  className = "h-5 w-5",
  ...props
}: {
  name?: string;
  className?: string;
} & React.SVGProps<SVGSVGElement>) {
  const Icon = getIconComponent(name);
  return <Icon className={className} {...props} />;
}
``