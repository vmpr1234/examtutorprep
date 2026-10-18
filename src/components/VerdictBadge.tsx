import { verdictLabel } from "../lib/exportResults";
import type { MarkResult } from "../lib/types";

const STYLES: Record<MarkResult["verdict"] | "none", string> = {
  correct: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  partial: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  incorrect: "bg-red-500/15 text-red-700 dark:text-red-300",
  skipped: "bg-muted/15 text-muted",
  none: "bg-muted/15 text-muted",
};

export function VerdictBadge({ result }: { result: MarkResult | undefined }) {
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STYLES[result?.verdict ?? "none"]}`}>
      {verdictLabel(result)}
    </span>
  );
}
