interface Props {
  hasDocuments: boolean;
  active: boolean;
  onToggle(): void;
}

export function MarkingModeButton({ hasDocuments, active, onToggle }: Props) {
  const disabled = !active && !hasDocuments;

  return (
    // The wrapper carries the tooltip, since disabled buttons don't get hover events.
    <span title={disabled ? "Upload a document first" : undefined} className="inline-block">
      <button
        type="button"
        onClick={onToggle}
        disabled={disabled}
        aria-pressed={active}
        className={`rounded-full border px-5 py-1.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
          active
            ? "border-accent bg-accent text-accent-contrast shadow-sm hover:opacity-90"
            : "border-line bg-raised text-ink hover:border-accent hover:text-accent disabled:hover:border-line disabled:hover:text-ink"
        }`}
      >
        {active ? "Exit Marking Mode" : "Marking Mode"}
      </button>
    </span>
  );
}
