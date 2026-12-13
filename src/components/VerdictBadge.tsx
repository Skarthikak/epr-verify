import StatusDot from "@/components/StatusDot";

export type Verdict =
  | "VERIFIED"
  | "FLAGGED"
  | "UNAVAILABLE"
  | "not_found";

const verdictTone: Record<Verdict, "green" | "red" | "amber"> = {
  VERIFIED: "green",
  FLAGGED: "red",
  UNAVAILABLE: "amber",
  not_found: "amber",
};

type VerdictBadgeProps = {
  verdict: Verdict;
  size?: "default" | "large";
};

export default function VerdictBadge({
  verdict,
  size = "default",
}: VerdictBadgeProps) {
  const label =
    verdict === "not_found"
      ? "🔍 Not Found"
      : verdict.charAt(0) + verdict.slice(1).toLowerCase();

  return (
    <span
      className={`verdict-badge verdict-badge--${verdict.toLowerCase()}${size === "large" ? " verdict-badge--large" : ""}`}
    >
      <StatusDot tone={verdictTone[verdict]} />
      {label}
    </span>
  );
}
