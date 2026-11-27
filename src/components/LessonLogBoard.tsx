import { useEffect, useState } from "react";
import { isoDate, logToMarkdown, sortLog, type LogEntry } from "../lib/tutor";
import { useLessonLog } from "../store/lessonLog";
import { usePlanning } from "../store/planning";
import { useDocuments, useSectionDocs } from "../store/documents";
import { useStudents } from "../store/students";
import { useToasts } from "../store/toasts";
import { useTutorView, type Prefill } from "../store/tutorView";
import { useWorkspaceKey } from "../store/workspace";
import { AREA, BoardHeader, CARD, FIELD, Label, SMALL_BUTTON } from "./formStyles";

type Draft = Omit<LogEntry, "id">;

/** The lesson's files: upload new ones, attach ones already uploaded, or detach them. */
function LogFiles({ ids = [], onChange }: { ids?: string[]; onChange(ids: string[]): void }) {
  const workspaceDocs = useSectionDocs();
  const all = useDocuments((s) => s.docs);
  const busy = useDocuments((s) => s.uploading > 0);
  const attached = ids.flatMap((id) => all.find((d) => d.id === id) ?? []);
  const available = workspaceDocs.filter((d) => !ids.includes(d.id));

  async function upload() {
    const added = await useDocuments.getState().pickAndUpload("lesson");
    if (added.length > 0) onChange([...ids, ...added]);
  }

  return (
    <div>
      <Label>Lesson files and sheets</Label>
      <div className="flex flex-wrap items-center gap-1.5">
        {attached.map((d) => (
          <span key={d.id} className="flex items-center border border-line bg-surface text-xs">
            <button type="button" onClick={() => useDocuments.getState().openDialog([d.id])} className="max-w-52 truncate px-2 py-1 hover:text-accent" title="Summary and where it's used">
              {d.name}
            </button>
            <button type="button" onClick={() => onChange(ids.filter((x) => x !== d.id))} className="border-l border-line px-1.5 py-1 text-muted hover:text-red-500" aria-label={`Detach ${d.name}`} title="Detach (the file is kept)">
              ×
            </button>
          </span>
        ))}
        <button type="button" onClick={() => void upload()} disabled={busy} className={`${SMALL_BUTTON} py-1 text-xs`}>
          {busy ? "Uploading…" : "Upload lesson files and sheets"}
        </button>
        {available.length > 0 && (
          <select
            value=""
            onChange={(e) => e.target.value && onChange([...ids, e.target.value])}
            aria-label="Attach a file that's already uploaded"
            className="border border-line bg-surface px-2 py-1 text-xs outline-none"
          >
            <option value="">Attach an uploaded file…</option>
            {available.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        )}
      </div>
    </div>
  );
}

const blank = (prefill?: Prefill): Draft => ({
  date: prefill?.date ?? isoDate(new Date()),
  topics: prefill?.topic ?? "",
  wentWell: "",
  needsWork: "",
  homework: "",
  nextSteps: "",
});

function EntryForm({ initial, onSave, onCancel }: { initial: Draft; onSave(d: Draft): void; onCancel(): void }) {
  const [d, setD] = useState(initial);
  const set = (patch: Partial<Draft>) => setD({ ...d, ...patch });

  return (
    <form
      className={`${CARD} space-y-3`}
      onSubmit={(e) => {
        e.preventDefault();
        onSave(d);
      }}
    >
      <div className="grid grid-cols-[10rem_1fr] gap-3">
        <div>
          <Label>Date</Label>
          <input type="date" required className={FIELD} value={d.date} onChange={(e) => set({ date: e.target.value })} />
        </div>
        <div>
          <Label>Topics covered</Label>
          <input className={FIELD} value={d.topics} onChange={(e) => set({ topics: e.target.value })} placeholder="e.g. Equations with brackets" autoFocus />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label>Went well</Label>
          <textarea className={AREA} value={d.wentWell} onChange={(e) => set({ wentWell: e.target.value })} />
        </div>
        <div>
          <Label>Needs work</Label>
          <textarea className={AREA} value={d.needsWork} onChange={(e) => set({ needsWork: e.target.value })} />
        </div>
        <div>
          <Label>Homework set</Label>
          <textarea className={AREA} value={d.homework} onChange={(e) => set({ homework: e.target.value })} />
        </div>
        <div>
          <Label>Next session</Label>
          <textarea className={AREA} value={d.nextSteps} onChange={(e) => set({ nextSteps: e.target.value })} />
        </div>
      </div>
      <LogFiles ids={d.fileIds} onChange={(fileIds) => set({ fileIds })} />
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className={SMALL_BUTTON}>
          Cancel
        </button>
        <button type="submit" className="btn-primary">
          Save entry
        </button>
      </div>
    </form>
  );
}

const FIELDS: [keyof Draft, string][] = [
  ["wentWell", "Went well"],
  ["needsWork", "Needs work"],
  ["homework", "Homework"],
  ["nextSteps", "Next session"],
];

/** Tutor Prep's lesson log: what was covered, what went well and what to do next, one log per student. */
export function LessonLogBoard() {
  const key = useWorkspaceKey();
  const student = useStudents((s) => s.students.find((x) => x.id === s.activeId)?.name);
  const entries = sortLog(useLessonLog((s) => s.entries[key]) ?? []);
  const prefill = useTutorView((s) => s.prefill);
  // A lesson opened from the calendar arrives as a new entry already filled in.
  const [editing, setEditing] = useState<string | "new" | undefined>(prefill ? "new" : undefined);
  const [newDraft] = useState(() => blank(prefill));
  const log = useLessonLog.getState();

  // The prefill has been used; clear it so it doesn't come back next time.
  useEffect(() => {
    if (prefill) useTutorView.getState().clearPrefill();
  }, [prefill]);

  function useInPlan(e: LogEntry) {
    const plan = usePlanning.getState();
    const notes = [e.needsWork && `Needs work: ${e.needsWork}`, e.nextSteps && `Plan: ${e.nextSteps}`].filter(Boolean).join("\n");
    plan.updateShort(key, { nextTime: notes });
    useTutorView.getState().go("plan");
    useToasts.getState().push("Added to the next-lesson notes.", "info");
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-3xl space-y-5 px-6 py-8">
        <BoardHeader
          badge="Lesson Log"
          title={student ? `${student}'s lessons` : "Lesson log"}
          note={student ? undefined : "Pick a student on the left to keep a log just for them."}
        >
          <button
            type="button"
            disabled={entries.length === 0}
            onClick={async () => {
              await navigator.clipboard.writeText(logToMarkdown(student ?? "General", entries));
              useToasts.getState().push("Log copied.", "info");
            }}
            className={SMALL_BUTTON}
          >
            Copy log
          </button>
          <button type="button" onClick={() => setEditing("new")} disabled={editing === "new"} className="btn-primary">
            New entry
          </button>
        </BoardHeader>

        {editing === "new" && (
          <EntryForm
            initial={newDraft}
            onSave={(d) => {
              log.add(key, d);
              setEditing(undefined);
            }}
            onCancel={() => setEditing(undefined)}
          />
        )}

        {entries.length === 0 && editing !== "new" && (
          <p className="border border-dashed border-line px-4 py-8 text-center text-sm text-muted">
            No lessons logged yet. Add one after each lesson, and the AI uses it when you ask for materials.
          </p>
        )}

        {entries.map((e) =>
          editing === e.id ? (
            <EntryForm
              key={e.id}
              initial={e}
              onSave={(d) => {
                log.update(key, e.id, d);
                setEditing(undefined);
              }}
              onCancel={() => setEditing(undefined)}
            />
          ) : (
            <article key={e.id} className={CARD}>
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="font-semibold">{e.topics || "Lesson"}</h2>
                <time className="shrink-0 text-xs tabular-nums text-muted">{e.date}</time>
              </div>
              <dl className="mt-2 space-y-1.5 text-sm leading-relaxed">
                {FIELDS.map(([field, label]) =>
                  e[field] ? (
                    <div key={field} className="flex gap-2">
                      <dt className="w-24 shrink-0 text-muted">{label}</dt>
                      <dd>{e[field]}</dd>
                    </div>
                  ) : null,
                )}
              </dl>
              <div className="mt-3">
                <LogFiles ids={e.fileIds} onChange={(fileIds) => log.update(key, e.id, { fileIds })} />
              </div>
              <div className="mt-3 flex gap-3 text-xs">
                <button type="button" onClick={() => useInPlan(e)} className="text-muted hover:text-accent hover:underline">
                  Use in next lesson plan
                </button>
                <button type="button" onClick={() => setEditing(e.id)} className="text-muted hover:text-accent hover:underline">
                  Edit
                </button>
                <button type="button" onClick={() => log.remove(key, e.id)} className="text-muted hover:text-red-500 hover:underline">
                  Delete
                </button>
              </div>
            </article>
          ),
        )}
      </div>
    </div>
  );
}
