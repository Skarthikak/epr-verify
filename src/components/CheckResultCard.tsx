import StatusDot from "@/components/StatusDot";

type CheckStatus = "pass" | "fail" | "warning" | "unavailable";

type CheckResultCardProps = {
  check: string;
  status: CheckStatus;
  reason: string;
};

const statusPresentation: Record<
  CheckStatus,
  { label: string; tone: "green" | "red" | "amber" | "muted" }
> = {
  pass: { label: "Passed", tone: "green" },
  fail: { label: "Flagged", tone: "red" },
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
      </div>
    </article>
  );
}
