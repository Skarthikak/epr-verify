import type { HTMLAttributes } from "react";

type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  variant?: "default" | "destructive";
};

export function Badge({
  className = "",
  variant = "default",
  ...props
}: BadgeProps) {
  const variantClass =
    variant === "destructive"
      ? "border-red-200 bg-red-50 text-red-800"
      : "border-emerald-200 bg-emerald-50 text-emerald-800";

  return (
    <span
      data-slot="badge"
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${variantClass} ${className}`}
      {...props}
    />
  );
}
