type StatusTone = "green" | "red" | "amber" | "blue" | "muted";

type StatusDotProps = {
  tone?: StatusTone;
  label?: string;
  className?: string;
};

export default function StatusDot({
  tone = "muted",
  label,
  className = "",
}: StatusDotProps) {
  return (
    <span
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={`status-dot status-dot--${tone} ${className}`}
    />
  );
}
