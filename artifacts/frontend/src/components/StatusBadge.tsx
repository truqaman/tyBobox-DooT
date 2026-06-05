import React from "react";

type Status = "unclaimed" | "claimed" | "refunded" | "expired";

interface StatusBadgeProps {
  status: Status;
  className?: string;
}

const statusConfig: Record<Status, { label: string; classes: string }> = {
  unclaimed: { label: "Unclaimed",  classes: "bg-yellow-500/20 text-yellow-300 border-yellow-500/30" },
  claimed:   { label: "Claimed",    classes: "bg-green-500/20  text-green-300  border-green-500/30" },
  refunded:  { label: "Refunded",   classes: "bg-gray-500/20   text-gray-300   border-gray-500/30" },
  expired:   { label: "Expired",    classes: "bg-red-500/20    text-red-300    border-red-500/30" },
};

export default function StatusBadge({ status, className = "" }: StatusBadgeProps) {
  const cfg = statusConfig[status];
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${cfg.classes} ${className}`}>
      {cfg.label}
    </span>
  );
}
