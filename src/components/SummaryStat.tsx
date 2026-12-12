type SummaryStatProps = {
  label: string;
  value: string;
  note?: string;
  tone?: "default" | "green" | "red" | "amber" | "blue";
};

export default function SummaryStat({
  label,
  value,
  note,
  tone = "default",
}: SummaryStatProps) {
  return (
    <article className={`summary-stat summary-stat--${tone}`}>
      <p className="summary-stat__label">{label}</p>
      <p className="summary-stat__value">{value}</p>
      {note ? <p className="summary-stat__note">{note}</p> : null}
    </article>
  );
}
