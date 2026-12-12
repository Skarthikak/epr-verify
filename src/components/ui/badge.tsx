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
      ? "ui-badge--danger"
      : "ui-badge--success";

  return (
    <span
      data-slot="badge"
      className={`ui-badge ${variantClass} ${className}`}
      {...props}
    />
  );
}
