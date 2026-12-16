import Link from "next/link";

import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      aria-hidden="true"
      className={cn("h-9 w-9", className)}
      fill="none"
    >
      <rect width="48" height="48" rx="14" fill="var(--primary)" />
      <path
        d="M11 30.5c4.2-7.8 8.6-11.7 13-11.7s8.8 3.9 13 11.7"
        stroke="var(--accent)"
        strokeWidth="3.4"
        strokeLinecap="round"
      />
      <path
        d="M11 22.5c4.2 7.8 8.6 11.7 13 11.7s8.8-3.9 13-11.7"
        stroke="var(--primary-foreground)"
        strokeWidth="3.4"
        strokeLinecap="round"
        opacity="0.85"
      />
      <circle cx="24" cy="30.5" r="3" fill="var(--primary-foreground)" />
    </svg>
  );
}

export function Wordmark({
  className,
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  return (
    <Link
      href="/"
      className={cn("group inline-flex min-h-11 items-center gap-3 rounded-xl", className)}
      aria-label="Tuláy home"
    >
      <BrandMark />
      <span className="leading-none">
        <span className="block font-serif text-2xl font-semibold tracking-tight text-foreground">
          Tuláy
        </span>
        {!compact ? (
          <span className="mt-1 block text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            by TOOL.AI
          </span>
        ) : null}
      </span>
    </Link>
  );
}
