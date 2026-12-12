import type { ReactNode } from "react";

type BentoCardProps = {
  title: ReactNode;
  children: ReactNode;
  className?: string;
};

export default function BentoCard({
  title,
  children,
  className = "",
}: BentoCardProps) {
  return (
    <article className={`bento-card ${className}`}>
      <h2 className="bento-card__title">{title}</h2>
      <div className="bento-card__content">{children}</div>
    </article>
  );
}
