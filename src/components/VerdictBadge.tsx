import StatusDot from "@/components/StatusDot";

export type Verdict =
  | "VERIFIED"
  | "FLAGGED"
  | "EXPIRED"
  | "REVOKED"
  | "UNAVAILABLE"
  | "NOT_FOUND"
  | "SOURCE_VERIFIED";

const verdictTone: Record<Verdict, "green" | "red" | "amber"> = {
  VERIFIED: "green",
  FLAGGED: "red",
  EXPIRED: "red",
  REVOKED: "red",
  UNAVAILABLE: "amber",
  NOT_FOUND: "amber",
  SOURCE_VERIFIED: "amber",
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
    verdict === "NOT_FOUND"
      ? "Not Found"
      : verdict === "SOURCE_VERIFIED"
        ? "Source Verified"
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
