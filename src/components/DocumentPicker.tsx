import { useEffect, useRef, useState } from "react";
import { guessRoleFromName } from "../lib/marking";
import type { DocRole, UploadedDoc } from "../lib/types";
import { useDocuments } from "../store/documents";
import { useMarking } from "../store/marking";
import { useToasts } from "../store/toasts";
import { FileIcon, ImageIcon } from "./icons";

const ROLE_LABELS: Record<DocRole, string> = {
  exam: "Exam paper",
  guide: "Marking guide / answer key",
  notes: "Reference notes",
};

/** Choose which documents to use in Marking Mode, in what order, and in what role. */
export function DocumentPicker() {
  const docs = useDocuments((s) => s.docs);
  const setRoles = useDocuments((s) => s.setRoles);
  const { begin, closePicker } = useMarking();

  /** Selected doc ids, in click order (then drag order). */
  const [selected, setSelected] = useState<string[]>([]);
  const [roles, setLocalRoles] = useState<Record<string, DocRole>>(() =>
    Object.fromEntries(docs.map((d) => [d.id, d.role ?? guessRoleFromName(d.name)])),
  );
  const [classifying, setClassifying] = useState(false);
  const edited = useRef(new Set<string>());
  const dragging = useRef<string | undefined>(undefined);

  // Ask the AI to guess roles for documents it hasn't seen yet. Roles the
  // student changes in the meantime are kept.
  useEffect(() => {
    const unknown = docs.filter((d) => !d.role).map((d) => d.id);
    if (unknown.length === 0) return;
    let cancelled = false;
    setClassifying(true);
    void window.api.marking.classify(unknown).then((outcome) => {
      if (cancelled) return;
      setClassifying(false);
      if (!outcome.ok) {
        useToasts.getState().push(`Couldn't guess document roles: ${outcome.error}`, "info");
        return;
      }
      setRoles(outcome.value);
      setLocalRoles((prev) => {
        const next = { ...prev };
        for (const { docId, role } of outcome.value) if (!edited.current.has(docId)) next[docId] = role;
        return next;
      });
    });
    return () => {
      cancelled = true;
    };
    // Only on open: later uploads don't re-trigger classification mid-pick.
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closePicker();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closePicker]);

  const byId = new Map(docs.map((d) => [d.id, d]));
  const chosen = selected.flatMap((id) => byId.get(id) ?? []);
  const canStart = chosen.some((d) => roles[d.id] === "exam");

  function toggle(id: string) {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }

  function changeRole(id: string, role: DocRole) {
    edited.current.add(id);
    setLocalRoles((r) => ({ ...r, [id]: role }));
  }

  function moveOver(targetId: string) {
    const from = dragging.current;
    if (!from || from === targetId) return;
    setSelected((s) => {
      const next = s.filter((id) => id !== from);
      next.splice(next.indexOf(targetId) + (s.indexOf(from) < s.indexOf(targetId) ? 1 : 0), 0, from);
      return next;
    });
  }

  function start() {
    setRoles(chosen.map((d) => ({ docId: d.id, role: roles[d.id] })));
    const withRole = (role: DocRole) => chosen.filter((d) => roles[d.id] === role);
    void begin({ exams: withRole("exam"), guides: withRole("guide"), notes: withRole("notes") });
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-6" onClick={closePicker}>
      <div
        className="flex max-h-full w-full max-w-3xl flex-col rounded-2xl border border-line bg-surface shadow-xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="picker-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 pt-6">
          <h2 id="picker-title" className="text-lg font-semibold">
            Choose documents for Marking Mode
          </h2>
          <p className="mt-1 text-sm text-muted">
            Tick the documents to use. Exam papers are worked through in the order you tick them.
          </p>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-2 gap-3 overflow-y-auto p-6 sm:grid-cols-3">
          {docs.map((doc) => (
            <PickerCard
              key={doc.id}
              doc={doc}
              position={selected.indexOf(doc.id) + 1}
              onToggle={() => toggle(doc.id)}
            />
          ))}
        </div>

        <div className="border-t border-line bg-panel/60 px-6 py-4">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-semibold tracking-wider text-muted uppercase">Selected</h3>
            {classifying && <span className="text-xs text-muted">Guessing document roles…</span>}
          </div>
          {chosen.length === 0 ? (
            <p className="py-2 text-sm text-muted">Nothing selected yet.</p>
          ) : (
            <ol className="space-y-1.5">
              {chosen.map((doc, i) => (
                <li
                  key={doc.id}
                  draggable
                  onDragStart={(e) => {
                    dragging.current = doc.id;
                    e.dataTransfer.effectAllowed = "move";
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    moveOver(doc.id);
                  }}
                  onDragEnd={() => (dragging.current = undefined)}
                  className="flex cursor-grab items-center gap-3 rounded-xl border border-line bg-raised px-3 py-2 active:cursor-grabbing"
                >
                  <span className="text-muted select-none" aria-hidden="true">
                    ⠿
                  </span>
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-accent text-xs font-semibold text-accent-contrast">
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm" title={doc.name}>
                    {doc.name}
                  </span>
                  <select
                    value={roles[doc.id]}
                    onChange={(e) => changeRole(doc.id, e.target.value as DocRole)}
                    aria-label={`Role of ${doc.name}`}
                    className="rounded-lg border border-line bg-surface px-2 py-1 text-sm outline-none focus:border-accent"
                  >
                    {(Object.keys(ROLE_LABELS) as DocRole[]).map((r) => (
                      <option key={r} value={r}>
                        {ROLE_LABELS[r]}
                      </option>
                    ))}
                  </select>
                </li>
              ))}
            </ol>
          )}
          {chosen.length > 0 && !canStart && (
            <p className="mt-2 text-sm text-danger">Choose at least one exam paper to start.</p>
          )}
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={closePicker} className="rounded-xl px-4 py-2 text-sm hover:bg-raised">
              Cancel
            </button>
            <button
              type="button"
              onClick={start}
              disabled={!canStart}
              className="rounded-xl bg-accent px-5 py-2 text-sm font-medium text-accent-contrast hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Start
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function PickerCard({ doc, position, onToggle }: { doc: UploadedDoc; position: number; onToggle(): void }) {
  const Icon = doc.type === "image" ? ImageIcon : FileIcon;
  const checked = position > 0;
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={onToggle}
      className={`relative flex flex-col items-start gap-2 rounded-xl border bg-raised p-3 pr-10 text-left shadow-sm transition-colors ${
        checked ? "border-accent ring-1 ring-accent" : "border-line hover:border-muted"
      }`}
    >
      <span
        className={`absolute top-2.5 right-2.5 flex size-5 items-center justify-center rounded border text-xs font-semibold ${
          checked ? "border-accent bg-accent text-accent-contrast" : "border-muted/60"
        }`}
        aria-hidden="true"
      >
        {checked ? position : ""}
      </span>
      <Icon width={22} height={22} className="text-muted" />
      <span className="line-clamp-2 text-sm font-medium break-all">{doc.name}</span>
      {doc.pages !== undefined && (
        <span className="text-xs text-muted">
          {doc.pages} {doc.pages === 1 ? "page" : "pages"}
        </span>
      )}
    </button>
  );
}
