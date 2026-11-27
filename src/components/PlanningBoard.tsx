import { useState, type ReactNode } from "react";
import { EMPTY_PLANS, usePlanning, type FortnightPlan, type LessonPlan, type PlanTab } from "../store/planning";
import { useStudents } from "../store/students";
import { useWorkspaceKey } from "../store/workspace";
import { ConfirmDialog } from "./ConfirmDialog";

const field =
  "w-full border border-line bg-surface px-3 py-2 text-sm outline-none placeholder:text-muted focus:border-muted/60";
const area = `${field} field-sizing-content min-h-[4.5rem] resize-none leading-6`;
const CARD = "border border-line bg-raised p-4";

function Label({ children }: { children: ReactNode }) {
  return <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">{children}</div>;
}

function lessonText(p: LessonPlan, who: string): string {
  const out: string[] = [`LESSON PLAN: ${p.topic || "Untitled"}`];
  out.push(`Student: ${who} | Date: ${p.date} | Length: ${p.duration} min`, "");
  out.push(`Objective: ${p.objective}`, `Success looks like: ${p.successCriteria}`, `Materials: ${p.materials}`, "");
  let t = 0;
  for (const ph of p.phases) {
    out.push(`[${t}-${t + ph.minutes} min] ${ph.name}`, ph.content, "");
    t += ph.minutes;
  }
  out.push(`Homework: ${p.homework}`, `Notes for next time: ${p.nextTime}`);
  return out.join("\n");
}

function fortnightText(p: FortnightPlan, who: string): string {
  const out = [`TWO-WEEK PLAN | Student: ${who}`, "", `Goals: ${p.goals}`, `Topics to cover: ${p.topics}`, ""];
  for (const w of p.weeks) {
    out.push(w.label.toUpperCase());
    w.lessons.forEach((l, i) => out.push(`  ${i + 1}. ${l.when || "-"}: ${l.focus}${l.notes ? ` (${l.notes})` : ""}`));
    out.push("");
  }
  out.push(`Checkpoint: ${p.checkpoint}`, `Keep an eye on: ${p.watch}`);
  return out.join("\n");
}

const TABS: { id: PlanTab; label: string; sub: string }[] = [
  { id: "short", label: "Next lesson", sub: "Short term" },
  { id: "long", label: "Next two weeks", sub: "Long term" },
];

/** Tutor Prep's Planning Mode: editable plans in the layouts tutors most often use, one set per student. */
export function PlanningBoard() {
  const key = useWorkspaceKey();
  const student = useStudents((s) => s.students.find((x) => x.id === s.activeId)?.name);
  const plans = usePlanning((s) => s.plans[key]) ?? EMPTY_PLANS;
  const tab = usePlanning((s) => s.tab);
  const { setTab, reset } = usePlanning.getState();
  const [copied, setCopied] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const who = student ?? "General";

  async function copy() {
    await navigator.clipboard.writeText(tab === "short" ? lessonText(plans.short, who) : fortnightText(plans.long, who));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-3xl space-y-6 px-6 py-8">
        <div className="flex items-start justify-between">
          <div>
            <span className="rounded-full bg-accent px-3 py-0.5 text-xs font-semibold text-accent-contrast">Planning Mode</span>
            <h1 className="mt-3 text-2xl font-semibold">{student ? `${student}'s plan` : "Plan"}</h1>
            {!student && <p className="mt-1 text-sm text-muted">Pick a student on the left to keep a plan just for them.</p>}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={copy} className="border border-line bg-raised px-3 py-1.5 text-sm hover:border-accent hover:text-accent">
              {copied ? "Copied" : "Copy plan"}
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="border border-line bg-raised px-3 py-1.5 text-sm text-muted hover:border-accent hover:text-accent"
            >
              New plan
            </button>
          </div>
        </div>

        <div role="tablist" className="flex border border-line">
          {TABS.map((t, i) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`flex-1 px-3 py-2 text-sm font-medium ${i > 0 ? "border-l border-line" : ""} ${
                tab === t.id ? "bg-surface text-ink" : "bg-panel text-muted hover:text-ink"
              }`}
            >
              {t.label} <span className="ml-1 text-xs font-normal text-muted">{t.sub}</span>
            </button>
          ))}
        </div>

        {tab === "short" ? <ShortTerm plan={plans.short} k={key} /> : <LongTerm plan={plans.long} k={key} />}
      </div>

      {confirmReset && (
        <ConfirmDialog
          title={`Start a new ${tab === "short" ? "lesson" : "two-week"} plan?`}
          body={`This clears the current ${tab === "short" ? "next-lesson" : "two-week"} plan${student ? ` for ${student}` : ""}.`}
          confirmLabel="Clear plan"
          onConfirm={() => {
            reset(key, tab);
            setConfirmReset(false);
          }}
          onCancel={() => setConfirmReset(false)}
        />
      )}
    </div>
  );
}

function ShortTerm({ plan, k }: { plan: LessonPlan; k: string }) {
  const { updateShort, updatePhase, addPhase, removePhase } = usePlanning.getState();
  const planned = plan.phases.reduce((n, p) => n + (Number(p.minutes) || 0), 0);
  const diff = planned - plan.duration;

  let start = 0;
  const starts = plan.phases.map((p) => {
    const s = start;
    start += Number(p.minutes) || 0;
    return s;
  });

  return (
    <>
      <section className="grid grid-cols-2 gap-3">
        <div>
          <Label>Topic</Label>
          <input className={field} value={plan.topic} onChange={(e) => updateShort(k, { topic: e.target.value })} placeholder="e.g. Quadratic equations" />
        </div>
        <div>
          <Label>Date</Label>
          <input type="date" className={field} value={plan.date} onChange={(e) => updateShort(k, { date: e.target.value })} />
        </div>
      </section>

      {/* Objective first: every guide says to start here */}
      <section className={`space-y-3 ${CARD}`}>
        <div>
          <Label>Objective: by the end of the lesson they will be able to…</Label>
          <textarea className={area} value={plan.objective} onChange={(e) => updateShort(k, { objective: e.target.value })} placeholder="One clear, testable outcome." />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label>Success looks like</Label>
            <textarea className={area} value={plan.successCriteria} onChange={(e) => updateShort(k, { successCriteria: e.target.value })} placeholder="How you'll know they got it." />
          </div>
          <div>
            <Label>Materials</Label>
            <textarea className={area} value={plan.materials} onChange={(e) => updateShort(k, { materials: e.target.value })} placeholder="Worksheets, past paper Q's, whiteboard…" />
          </div>
        </div>
      </section>

      <section>
        <div className="mb-1 flex items-center justify-between text-xs text-muted">
          <span>
            Lesson length{" "}
            <input
              type="number"
              min={10}
              step={5}
              value={plan.duration}
              onChange={(e) => updateShort(k, { duration: Number(e.target.value) || 0 })}
              className="mx-1 w-16 border border-line bg-surface px-1.5 py-0.5 text-center text-ink outline-none"
            />
            min
          </span>
          <span className={diff === 0 ? "" : diff > 0 ? "text-red-500" : "text-amber-500"}>
            {planned} min planned{diff > 0 ? ` (${diff} over)` : diff < 0 ? ` (${-diff} spare)` : ""}
          </span>
        </div>
        <div className="flex h-2 overflow-hidden bg-line">
          {plan.phases.map((p, i) => (
            <div
              key={p.id}
              title={`${p.name}: ${p.minutes} min`}
              style={{ width: `${((Number(p.minutes) || 0) / Math.max(planned, plan.duration, 1)) * 100}%` }}
              className={i % 2 ? "bg-accent/60" : "bg-accent"}
            />
          ))}
        </div>
      </section>

      <section className="space-y-3">
        {plan.phases.map((p, i) => (
          <div key={p.id} className={CARD}>
            <div className="mb-2 flex items-center gap-3">
              <span className="w-16 shrink-0 text-xs tabular-nums text-muted">
                {starts[i]}–{starts[i] + (Number(p.minutes) || 0)} min
              </span>
              <input
                value={p.name}
                onChange={(e) => updatePhase(k, p.id, { name: e.target.value })}
                aria-label="Section name"
                className="min-w-0 flex-1 bg-transparent font-semibold outline-none"
              />
              <input
                type="number"
                min={0}
                step={5}
                value={p.minutes}
                onChange={(e) => updatePhase(k, p.id, { minutes: Number(e.target.value) || 0 })}
                aria-label="Minutes"
                className="w-14 border border-line bg-surface px-1.5 py-0.5 text-center text-sm outline-none"
              />
              <button type="button" onClick={() => removePhase(k, p.id)} aria-label="Remove section" title="Remove section" className="px-1 text-muted hover:text-red-500">
                ×
              </button>
            </div>
            <textarea className={area} value={p.content} onChange={(e) => updatePhase(k, p.id, { content: e.target.value })} placeholder={p.hint} />
          </div>
        ))}
        <button type="button" onClick={() => addPhase(k)} className="w-full border border-dashed border-line py-2 text-sm text-muted hover:border-accent hover:text-accent">
          + Add section
        </button>
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label>Homework</Label>
          <textarea className={area} value={plan.homework} onChange={(e) => updateShort(k, { homework: e.target.value })} placeholder="Short, tied to today's objective." />
        </div>
        <div>
          <Label>Notes for next time</Label>
          <textarea className={area} value={plan.nextTime} onChange={(e) => updateShort(k, { nextTime: e.target.value })} placeholder="What went well, what to revisit…" />
        </div>
      </section>
    </>
  );
}

function LongTerm({ plan, k }: { plan: FortnightPlan; k: string }) {
  const { updateLong, updateLesson, addLesson, removeLesson } = usePlanning.getState();

  return (
    <>
      <section className={`space-y-3 ${CARD}`}>
        <div>
          <Label>Goals for the next two weeks</Label>
          <textarea className={area} value={plan.goals} onChange={(e) => updateLong(k, { goals: e.target.value })} placeholder="What should be different in two weeks' time?" />
        </div>
        <div>
          <Label>Topics and skills to cover</Label>
          <textarea className={area} value={plan.topics} onChange={(e) => updateLong(k, { topics: e.target.value })} placeholder="In rough order: what builds on what…" />
        </div>
      </section>

      {plan.weeks.map((w) => (
        <section key={w.id} className="space-y-2">
          <h2 className="text-sm font-semibold">{w.label}</h2>
          {w.lessons.map((l, i) => (
            <div key={l.id} className={`${CARD} space-y-2`}>
              <div className="flex items-center gap-3">
                <span className="w-14 shrink-0 text-xs text-muted">Lesson {i + 1}</span>
                <input
                  value={l.when}
                  onChange={(e) => updateLesson(k, w.id, l.id, { when: e.target.value })}
                  placeholder="Day or date"
                  aria-label="Day or date"
                  className={`${field} w-40 shrink-0`}
                />
                <input
                  value={l.focus}
                  onChange={(e) => updateLesson(k, w.id, l.id, { focus: e.target.value })}
                  placeholder="Focus for this lesson"
                  aria-label="Focus"
                  className={field}
                />
                <button type="button" onClick={() => removeLesson(k, w.id, l.id)} aria-label="Remove lesson" title="Remove lesson" className="px-1 text-muted hover:text-red-500">
                  ×
                </button>
              </div>
              <textarea
                className={`${area} min-h-0`}
                value={l.notes}
                onChange={(e) => updateLesson(k, w.id, l.id, { notes: e.target.value })}
                placeholder="Key activities, resources, anything to prepare…"
                rows={1}
              />
            </div>
          ))}
          <button type="button" onClick={() => addLesson(k, w.id)} className="w-full border border-dashed border-line py-1.5 text-sm text-muted hover:border-accent hover:text-accent">
            + Add lesson to {w.label}
          </button>
        </section>
      ))}

      <section className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label>Checkpoint</Label>
          <textarea className={area} value={plan.checkpoint} onChange={(e) => updateLong(k, { checkpoint: e.target.value })} placeholder="A mini-test or review to see how it's gone." />
        </div>
        <div>
          <Label>Keep an eye on</Label>
          <textarea className={area} value={plan.watch} onChange={(e) => updateLong(k, { watch: e.target.value })} placeholder="Recurring mistakes, confidence, upcoming exams…" />
        </div>
      </section>
    </>
  );
}
