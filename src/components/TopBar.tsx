import Link from "next/link";
import StatusDot from "@/components/StatusDot";

export default function TopBar() {
  return (
    <header className="top-bar">
      <Link href="/" className="top-bar__brand" aria-label="EPR Verify home">
        <StatusDot tone="green" />
        <span>EPR Verify</span>
      </Link>
      <div className="top-bar__actions">
        <span className="live-indicator">
          <StatusDot tone="green" />
          LIVE
        </span>
        <a
          className="top-bar__github"
          href="https://github.com/Skarthikak/epr-verify"
          target="_blank"
          rel="noreferrer"
          aria-label="EPR Verify on GitHub"
        >
          GitHub <span aria-hidden="true">↗</span>
        </a>
      </div>
    </header>
  );
}
