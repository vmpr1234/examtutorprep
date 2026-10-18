import { useToasts } from "../store/toasts";
import { CloseIcon } from "./icons";

export function Toasts() {
  const { toasts, dismiss } = useToasts();
  return (
    <div className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-96 flex-col gap-2" aria-live="polite">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex items-start gap-2 rounded-xl border bg-raised px-3.5 py-2.5 text-sm shadow-lg ${
            t.tone === "error" ? "border-danger/50" : "border-line"
          }`}
        >
          <span className={`flex-1 ${t.tone === "error" ? "text-danger" : ""}`}>{t.message}</span>
          <button
            type="button"
            onClick={() => dismiss(t.id)}
            className="text-muted hover:text-ink"
            aria-label="Dismiss"
          >
            <CloseIcon width={14} height={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
