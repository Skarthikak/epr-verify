type CapacityBarProps = {
  value: number;
  label?: string;
};

export default function CapacityBar({
  value,
  label = "Capacity utilization",
}: CapacityBarProps) {
  const boundedValue = Math.max(0, Math.min(100, value));

  return (
    <div className="capacity-bar">
      <div className="capacity-bar__heading">
        <span>{label}</span>
        <strong>{boundedValue}%</strong>
      </div>
      <div
        className="capacity-bar__track"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={boundedValue}
      >
        <span
          className="capacity-bar__fill"
          style={{ width: `${boundedValue}%` }}
        />
      </div>
    </div>
  );
}
