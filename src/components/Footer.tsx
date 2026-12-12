import Link from "next/link";

export default function Footer() {
  return (
    <footer className="site-footer">
      <span>
        EPR Verify <span aria-hidden="true">·</span> Rule 11A Compliance{" "}
        <span aria-hidden="true">·</span> {new Date().getFullYear()}
      </span>
      <Link href="/privacy" className="site-footer__link">
        Privacy
      </Link>
    </footer>
  );
}
