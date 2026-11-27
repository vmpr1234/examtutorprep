import { useEffect, type ReactNode } from "react";

interface Props {
  label: string;
  /** Closes on Escape and on a click outside. Leave out for a dialog that must be answered. */
  onClose?(): void;
  /** Width and layout of the panel. */
  className?: string;
  children: ReactNode;
}

export function Modal({ label, onClose, className = "", children }: Props) {
  useEffect(() => {
    if (!onClose) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
        className={`w-full rounded-2xl border border-line bg-surface shadow-xl ${className}`}
      >
        {children}
      </div>
    </div>
  );
}
