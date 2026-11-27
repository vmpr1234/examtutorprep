import type { ReactNode } from "react";

export const FIELD =
  "w-full border border-line bg-surface px-3 py-2 text-sm outline-none placeholder:text-muted focus:border-muted/60";
export const AREA = `${FIELD} field-sizing-content min-h-[4.5rem] resize-none leading-6`;
export const CARD = "border border-line bg-raised p-4";
export const SMALL_BUTTON =
  "border border-line bg-raised px-3 py-1.5 text-sm hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:border-line disabled:hover:text-ink";

export function Label({ children }: { children: ReactNode }) {
  return <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">{children}</div>;
}

/** The pill and heading at the top of a Tutor Prep tool. */
export function BoardHeader({ badge, title, note, children }: { badge: string; title: string; note?: string; children?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <span className="rounded-full bg-accent px-3 py-0.5 text-xs font-semibold text-accent-contrast">{badge}</span>
        <h1 className="mt-3 text-2xl font-semibold">{title}</h1>
        {note && <p className="mt-1 text-sm text-muted">{note}</p>}
      </div>
      <div className="flex shrink-0 gap-2">{children}</div>
    </div>
  );
}
