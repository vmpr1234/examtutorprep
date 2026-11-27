import { useState } from "react";
import { pagesLabel } from "../lib/documents";
import { SECTIONS, SECTION_IDS } from "../lib/sections";
import type { Section } from "../lib/types";
import { placesOf, useDocuments, type Doc } from "../store/documents";
import { useFolders } from "../store/folders";
import { useStudents } from "../store/students";
import { useUploadPrefs } from "../store/uploadPrefs";
import { CloseIcon } from "./icons";
import { Modal } from "./Modal";
import { Spinner } from "./Spinner";

const CHIP = "rounded-full border px-2.5 py-0.5 text-xs transition-colors";

/** Chips for the folders in one workspace, plus a way to make a new one. */
function FolderChips({ doc, scope, label }: { doc: Doc; scope: string; label: string }) {
  const folders = useFolders((s) => s.folders).filter((f) => f.scope === scope);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const update = useDocuments.getState().update;

  function toggle(id: string) {
    update(doc.id, { folderIds: doc.folderIds.includes(id) ? doc.folderIds.filter((f) => f !== id) : [...doc.folderIds, id] });
  }

  function create() {
    const id = useFolders.getState().ensure(name, scope);
    if (id && !doc.folderIds.includes(id)) update(doc.id, { folderIds: [...doc.folderIds, id] });
    setName("");
    setAdding(false);
  }

  return (
    <div>
      <div className="mb-1 text-xs text-muted">{label}</div>
      <div className="flex flex-wrap items-center gap-1.5">
        {folders.map((f) => {
          const on = doc.folderIds.includes(f.id);
          return (
            <button
              key={f.id}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(f.id)}
              className={`${CHIP} ${on ? "border-accent bg-accent text-accent-contrast" : "border-line bg-raised hover:border-accent hover:text-accent"}`}
            >
              {f.name}
            </button>
          );
        })}
        {adding ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              create();
            }}
          >
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => (name.trim() ? create() : setAdding(false))}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.stopPropagation();
                  setAdding(false);
                }
              }}
              placeholder="Folder name"
              aria-label="New folder name"
              className="w-28 border border-line bg-surface px-2 py-0.5 text-xs outline-none"
            />
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className={`${CHIP} border-dashed border-line text-muted hover:border-accent hover:text-accent`}
          >
            + New
          </button>
        )}
      </div>
    </div>
  );
}

function DocBlock({ doc }: { doc: Doc }) {
  const { update, tidyFolders } = useDocuments.getState();
  const students = useStudents((s) => s.students);
  const inLesson = doc.sections.includes("lesson");

  function setSections(next: Section[]) {
    if (next.length === 0) return; // a file has to live somewhere
    update(doc.id, { sections: next, studentId: next.includes("lesson") ? doc.studentId : undefined });
    tidyFolders(doc.id);
  }

  function setStudent(id: string) {
    update(doc.id, { studentId: id || undefined });
    tidyFolders(doc.id);
  }

  const places = placesOf(doc);
  const studentName = (id?: string) => students.find((s) => s.id === id)?.name;
  const placeLabel = (s: Section) =>
    s === "lesson" ? `Tutor Prep · ${doc.studentId ? studentName(doc.studentId) : "General"}` : "Exam Prep";
  const detail = [doc.type.toUpperCase(), doc.pages !== undefined ? pagesLabel(doc.pages) : undefined].filter(Boolean).join(" · ");

  return (
    <div className="space-y-4">
      <div>
        <div className="truncate font-medium" title={doc.name}>
          {doc.name}
        </div>
        <div className="text-xs text-muted">{detail}</div>
      </div>

      <div>
        <div className="eyebrow mb-1 text-muted">Summary</div>
        {doc.analysing ? (
          <Spinner label="Reading this file…" />
        ) : doc.summary ? (
          <p className="text-sm leading-relaxed">{doc.summary}</p>
        ) : (
          <p className="text-sm text-muted">No summary available. Check your API key in Settings.</p>
        )}
        {doc.usage && !doc.analysing && (
          <p className="mt-2 text-sm leading-relaxed">
            <span className="font-medium">Best used for: </span>
            {doc.usage}
          </p>
        )}
      </div>

      <div>
        <div className="eyebrow mb-1.5 text-muted">Used in</div>
        <div className="flex flex-wrap gap-4">
          {SECTION_IDS.map((s) => {
            const on = doc.sections.includes(s);
            const suggested = !on && doc.suggestedSections?.includes(s);
            return (
              <label key={s} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() => setSections(on ? doc.sections.filter((x) => x !== s) : [...doc.sections, s])}
                  className="size-4"
                />
                {SECTIONS[s].label}
                {suggested && <span className="rounded-full bg-raised px-1.5 text-[11px] text-muted">suggested</span>}
              </label>
            );
          })}
        </div>
        {inLesson && (
          <label className="mt-2.5 flex items-center gap-2 text-sm">
            <span className="text-muted">Student</span>
            <select
              value={doc.studentId ?? ""}
              onChange={(e) => setStudent(e.target.value)}
              className="border border-line bg-surface px-2 py-1 text-sm outline-none"
            >
              <option value="">General (no student)</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {inLesson && doc.studentId && (
          <p className="mt-1 text-xs text-muted">In Tutor Prep, only {studentName(doc.studentId)}'s workspace can see this.</p>
        )}
      </div>

      <div className="space-y-2.5">
        <div className="eyebrow text-muted">Folders</div>
        {doc.sections.map((s, i) => (
          <FolderChips key={places[i]} doc={doc} scope={places[i]} label={placeLabel(s)} />
        ))}
      </div>
    </div>
  );
}

/** Small window: what a file is, where it's used and which folders it's in. Opens after an upload, or when a file is clicked. */
export function FileDialog() {
  const ids = useDocuments((s) => s.dialogIds);
  const docs = useDocuments((s) => s.docs).filter((d) => ids.includes(d.id));
  const close = useDocuments((s) => s.closeDialog);
  const { askAfterUpload, setAsk } = useUploadPrefs();
  const many = docs.length > 1;

  if (docs.length === 0) return null;
  return (
    <Modal label="File details" onClose={close} className="relative flex max-h-full max-w-lg flex-col">
      <button
        type="button"
        onClick={close}
        className="absolute top-3 right-3 rounded-md p-1 text-muted hover:bg-panel hover:text-ink"
        aria-label="Close"
        title="Close"
      >
        <CloseIcon width={18} height={18} />
      </button>
      <div className="overflow-y-auto p-6">
        <h2 className="text-lg font-semibold">{many ? "Where should these go?" : "File details"}</h2>
        {many && <p className="mt-0.5 text-sm text-muted">Sorted for you. Change anything, or just press Done.</p>}
        <div className="mt-5 space-y-6 divide-y divide-line [&>*:not(:first-child)]:pt-6">
          {docs.map((d) => (
            <DocBlock key={d.id} doc={d} />
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-line px-6 py-3">
        <label className="flex items-center gap-2 text-xs text-muted">
          <input type="checkbox" checked={!askAfterUpload} onChange={(e) => setAsk(!e.target.checked)} className="size-3.5" />
          Don't show this after uploads
        </label>
        <button type="button" onClick={close} autoFocus className="btn-primary">
          Done
        </button>
      </div>
    </Modal>
  );
}
