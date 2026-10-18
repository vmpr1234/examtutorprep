interface Props {
  hasDocuments: boolean;
  active: boolean;
  /** Marking Mode itself arrives in the next build slice. */
  available: boolean;
  onToggle(): void;
}

export function MarkingModeButton({ hasDocuments, active, available, onToggle }: Props) {
  const disabled = !hasDocuments || !available;
  const tooltip = !hasDocuments
    ? "Upload a document first"
    : !available
      ? "Marking Mode is coming in the next build"
      : undefined;

  return (
    // The wrapper carries the tooltip, since disabled buttons don't get hover events.
    <span title={tooltip} className="inline-block">
      <button
        type="button"
        onClick={onToggle}
        disabled={disabled}
        aria-pressed={active}
        className={`rounded-full border px-5 py-1.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
          active
            ? "border-accent bg-accent text-accent-contrast"
            : "border-line bg-raised text-ink hover:border-accent hover:text-accent disabled:hover:border-line disabled:hover:text-ink"
        }`}
      >
        {active ? "Exit Marking Mode" : "Marking Mode"}
      </button>
    </span>
  );
}
