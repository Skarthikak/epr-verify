import StatusDot from "@/components/StatusDot";

type CheckStatus =
  | "pass"
  | "fail"
  | "flag"
  | "pending"
  | "warning"
  | "unavailable";

type CheckResultCardProps = {
  check: string;
  status: CheckStatus;
  reason: string;
  evidence?: string;
};

const statusPresentation: Record<
  CheckStatus,
  { label: string; tone: "green" | "red" | "amber" | "muted" }
> = {
  pass: { label: "Passed", tone: "green" },
  fail: { label: "Flagged", tone: "red" },
  flag: { label: "Flagged", tone: "red" },
  pending: { label: "Pending", tone: "amber" },
  warning: { label: "Warning", tone: "amber" },
  unavailable: { label: "Unavailable", tone: "muted" },
};

function formatCheckName(check: string) {
  return check
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export default function CheckResultCard({
  check,
  status,
  reason,
  evidence,
}: CheckResultCardProps) {
  const presentation = statusPresentation[status];

  return (
    <article className="check-result-card">
      <StatusDot tone={presentation.tone} />
      <div className="check-result-card__body">
        <div className="check-result-card__heading">
          <h3>{formatCheckName(check)}</h3>
          <span className="check-result-card__status">{presentation.label}</span>
        </div>
        <p>{reason}</p>
        {evidence ? <p className="text-xs text-muted">{evidence}</p> : null}
      </div>
    </article>
  );
}
