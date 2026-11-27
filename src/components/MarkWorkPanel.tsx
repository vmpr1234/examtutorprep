import { useState } from "react";
import { clampMarks, isoDate, markedToMarkdown, markedTotals, marksLabel, verdictOf, type MarkedWork, type Verdict } from "../lib/tutor";
import { useSectionDocs } from "../store/documents";
import { useLessonLog } from "../store/lessonLog";
import { useMaterials } from "../store/materials";
import { useStudents } from "../store/students";
import { useToasts } from "../store/toasts";
import { useWorkspaceKey } from "../store/workspace";
import { AREA, CARD, FIELD, Label, SMALL_BUTTON } from "./formStyles";
import { Spinner } from "./Spinner";

const NO_WORK: MarkedWork[] = [];

const VERDICT_STYLE: Record<Verdict, string> = {
  correct: "border-l-emerald-500",
  partial: "border-l-amber-500",
  incorrect: "border-l-red-500",
};

function Result({ work, studentName }: { work: MarkedWork; studentName: string }) {
  const key = useWorkspaceKey();
  const { updateItem, updateMarked, removeMarked } = useMaterials.getState();
  const totals = markedTotals(work.items);

  async function save() {
    const outcome = await window.api.files.saveMarkdown(`Feedback - ${work.docName}.md`, markedToMarkdown(work, studentName));
    if (!outcome.ok) useToasts.getState().push(outcome.error);
  }

  function toLog() {
    useLessonLog.getState().add(key, {
      date: isoDate(new Date()),
      topics: `Marked: ${work.docName}`,
      wentWell: work.strengths,
      needsWork: work.nextSteps,
      homework: "",
      nextSteps: "",
    });
    useToasts.getState().push("Added to the lesson log.", "info");
  }

  return (
    <div className={`${CARD} space-y-4`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-lg font-semibold">{work.docName}</h2>
          {work.subject && <p className="text-xs text-muted">{work.subject}</p>}
        </div>
        <div className="shrink-0 text-right">
          <div className="text-2xl font-semibold tabular-nums">
            {marksLabel(totals.awarded)} / {marksLabel(totals.available)}
          </div>
          <div className="text-xs text-muted">{totals.percentage}%</div>
        </div>
      </div>

      <p className="text-sm leading-relaxed">{work.overview}</p>

      <div className="space-y-2">
        {work.items.map((item) => (
          <div key={item.id} className={`border border-line border-l-[3px] bg-surface p-3 ${VERDICT_STYLE[verdictOf(item)]}`}>
            <div className="flex items-center gap-3">
              <span className="font-medium">{item.label}</span>
              <span className="min-w-0 flex-1 truncate text-xs text-muted" title={item.studentAnswer}>
                {item.studentAnswer}
              </span>
              <input
                type="number"
                min={0}
                max={item.marksAvailable}
                step={0.5}
                value={item.marksAwarded}
                aria-label={`Marks for ${item.label}`}
                onChange={(e) => updateItem(work.id, item.id, { marksAwarded: clampMarks(Number(e.target.value), item.marksAvailable) })}
                className="w-16 border border-line bg-raised px-1.5 py-0.5 text-center text-sm tabular-nums outline-none"
              />
              <span className="text-xs text-muted">/ {marksLabel(item.marksAvailable)}</span>
            </div>
            <textarea
              value={item.feedback}
              onChange={(e) => updateItem(work.id, item.id, { feedback: e.target.value })}
              aria-label={`Feedback for ${item.label}`}
              className={`${AREA} mt-2 min-h-0`}
              rows={1}
            />
          </div>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label>What went well</Label>
          <textarea className={AREA} value={work.strengths} onChange={(e) => updateMarked(work.id, { strengths: e.target.value })} />
        </div>
        <div>
          <Label>Next steps</Label>
          <textarea className={AREA} value={work.nextSteps} onChange={(e) => updateMarked(work.id, { nextSteps: e.target.value })} />
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-t border-line pt-3">
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(markedToMarkdown(work, studentName));
            useToasts.getState().push("Feedback copied.", "info");
          }}
          className={SMALL_BUTTON}
        >
          Copy feedback
        </button>
        <button type="button" onClick={() => void save()} className={SMALL_BUTTON}>
          Save as file
        </button>
        <button type="button" onClick={toLog} className={SMALL_BUTTON}>
          Add to lesson log
        </button>
        <button type="button" onClick={() => removeMarked(work.id)} className="ml-auto border border-line px-3 py-1.5 text-sm text-muted hover:text-red-500">
          Delete
        </button>
      </div>
    </div>
  );
}

/** Mark a student's uploaded work: AI marks and feedback the tutor can edit before passing on. */
export function MarkWorkPanel() {
  const key = useWorkspaceKey();
  const docs = useSectionDocs();
  const student = useStudents((s) => s.students.find((x) => x.id === s.activeId)?.name);
  const results = useMaterials((s) => s.marked[key]) ?? NO_WORK;
  const busy = useMaterials((s) => s.busy.mark);
  const [workId, setWorkId] = useState("");
  const [guideId, setGuideId] = useState("");
  const [subject, setSubject] = useState("");
  const [selected, setSelected] = useState<string>();

  const current = results.find((r) => r.id === selected) ?? results[0];

  async function mark() {
    const id = await useMaterials.getState().markWork({ workDocId: workId, guideDocId: guideId || undefined, subject });
    if (id) setSelected(id);
  }

  return (
    <>
      {docs.length === 0 ? (
        <p className="border border-dashed border-line px-4 py-8 text-center text-sm text-muted">
          Upload the student's work first (a PDF, Word file, text file or a photo of their handwriting). It appears here to mark.
        </p>
      ) : (
        <form
          className={`${CARD} space-y-3`}
          onSubmit={(e) => {
            e.preventDefault();
            void mark();
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Student's work</Label>
              <select className={FIELD} value={workId} onChange={(e) => setWorkId(e.target.value)}>
                <option value="">Choose a file…</option>
                {docs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label>Marking guide or task sheet (optional)</Label>
              <select className={FIELD} value={guideId} onChange={(e) => setGuideId(e.target.value)}>
                <option value="">None: mark it against its own correct answers</option>
                {docs
                  .filter((d) => d.id !== workId)
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>
          <div className="flex items-end gap-3">
            <div className="flex-1">
              <Label>Subject</Label>
              <input className={FIELD} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Year 8 Maths" />
            </div>
            <button type="submit" disabled={!workId || busy} className="btn-primary disabled:cursor-not-allowed disabled:opacity-45">
              {busy ? "Marking…" : "Mark work"}
            </button>
          </div>
          {busy && <Spinner label="Reading and marking the work…" />}
        </form>
      )}

      {results.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {results.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setSelected(r.id)}
              aria-pressed={r.id === current?.id}
              className={`rounded-full border px-3 py-0.5 text-xs ${r.id === current?.id ? "border-accent bg-accent text-accent-contrast" : "border-line bg-raised hover:border-accent hover:text-accent"}`}
            >
              {r.docName}
            </button>
          ))}
        </div>
      )}

      {current && <Result key={current.id} work={current} studentName={student ?? "Student"} />}
    </>
  );
}
