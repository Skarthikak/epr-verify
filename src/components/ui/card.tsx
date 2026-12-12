import type { HTMLAttributes } from "react";

type CardProps = HTMLAttributes<HTMLDivElement>;

export function Card({ className = "", ...props }: CardProps) {
  return (
    <div
      data-slot="card"
      className={`ui-card ${className}`}
      {...props}
    />
  );
}

export function CardHeader({ className = "", ...props }: CardProps) {
  return (
    <div
      data-slot="card-header"
      className={`ui-card__header ${className}`}
      {...props}
    />
  );
}

export function CardTitle({ className = "", ...props }: CardProps) {
  return (
    <h2
      data-slot="card-title"
      className={`ui-card__title ${className}`}
      {...props}
    />
  );
}

export function CardDescription({ className = "", ...props }: CardProps) {
  return (
    <p
      data-slot="card-description"
      className={`ui-card__description ${className}`}
      {...props}
    />
  );
}

export function CardContent({ className = "", ...props }: CardProps) {
  return (
    <div
      data-slot="card-content"
      className={`ui-card__content ${className}`}
      {...props}
    />
  );
}
