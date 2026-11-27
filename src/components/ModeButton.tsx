interface Props {
  label: string;
  active: boolean;
  onToggle(): void;
}

/** The pill buttons under the message box (Planning Mode, Lesson Log, ...), styled like Marking Mode. */
export function ModeButton({ label, active, onToggle }: Props) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={active}
      className={`rounded-full border px-5 py-1.5 text-sm font-medium transition-colors ${
        active
          ? "border-accent bg-accent text-accent-contrast shadow-sm hover:opacity-90"
          : "border-line bg-raised text-ink hover:border-accent hover:text-accent"
      }`}
    >
      {active ? `Exit ${label}` : label}
    </button>
  );
}
