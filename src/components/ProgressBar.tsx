import type { CSSProperties } from "react";

const DOT_COUNT = 13;

export default function ProgressBar() {
  return (
    <div className="verification-progress" role="status" aria-live="polite">
      <p className="verification-progress__title">Checking available evidence…</p>
      <p className="verification-progress__description">
        Running the configured verification checks.
      </p>
      <div
        className="verification-progress__dots"
        aria-label="Verification in progress"
      >
        {Array.from({ length: DOT_COUNT }, (_, index) => (
          <span
            key={index}
            className="verification-progress__dot"
            style={{ "--dot-index": index } as CSSProperties}
          />
        ))}
      </div>
    </div>
  );
}
