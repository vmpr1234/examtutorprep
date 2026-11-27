import { useState } from "react";
import { materialMarks, materialToMarkdown, type MaterialLevel, type MaterialSet } from "../lib/tutor";
import type { Material } from "../lib/schemas";
import { useMaterials } from "../store/materials";
import { useStudents } from "../store/students";
import { useToasts } from "../store/toasts";
import { useWorkspaceKey } from "../store/workspace";
import { BoardHeader, CARD, FIELD, Label, SMALL_BUTTON } from "./formStyles";
import { MarkWorkPanel } from "./MarkWorkPanel";
import { Spinner } from "./Spinner";

type Version = "standard" | "support" | "stretch";
const VERSIONS: { id: Version; label: string }[] = [
  { id: "standard", label: "Standard" },
  { id: "support", label: "Support" },
  { id: "stretch", label: "Stretch" },
];
const NO_SETS: MaterialSet[] = [];

function MaterialView({ material, version }: { material: Material; version: Version }) {
  const [answers, setAnswers] = useState(false);
  const label = version === "standard" ? undefined : version === "support" ? "Support" : "Stretch";

  async function copy(withAnswers: boolean) {
    await navigator.clipboard.writeText(materialToMarkdown(material, withAnswers, label));
    useToasts.getState().push(withAnswers ? "Copied with answers." : "Copied (no answers).", "info");
  }

  async function save() {
    const name = `${material.title}${label ? ` (${label})` : ""}.md`;
    const outcome = await window.api.files.saveMarkdown(name, materialToMarkdown(material, true, label));
    if (!outcome.ok) useToasts.getState().push(outcome.error);
  }

  return (
    <div className={`${CARD} space-y-4`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{material.title}</h2>
          <p className="text-xs text-muted">
            {material.questions.length} questions · {materialMarks(material)} marks
          </p>
        </div>
        <label className="flex shrink-0 items-center gap-2 text-sm">
          <input type="checkbox" checked={answers} onChange={(e) => setAnswers(e.target.checked)} className="size-4" />
          Show answers
        </label>
      </div>
      {material.instructions && <p className="text-sm italic text-muted">{material.instructions}</p>}
      <ol className="space-y-3">
        {material.questions.map((q, i) => (
          <li key={i} className="flex gap-3 text-sm leading-relaxed">
            <span className="w-5 shrink-0 text-muted">{i + 1}.</span>
            <div className="min-w-0 flex-1">
              <div className="whitespace-pre-wrap">
                {q.text} <span className="text-xs text-muted">[{q.marks}]</span>
              </div>
              {answers && (
                <div className="mt-1 border-l-2 border-accent pl-2.5 text-xs text-muted">
                  <div className="font-medium text-ink">{q.answer}</div>
                  {q.working && <div className="whitespace-pre-wrap">{q.working}</div>}
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2 border-t border-line pt-3">
        <button type="button" onClick={() => void copy(false)} className={SMALL_BUTTON}>
          Copy for student
        </button>
        <button type="button" onClick={() => void copy(true)} className={SMALL_BUTTON}>
          Copy with answers
        </button>
        <button type="button" onClick={() => void save()} className={SMALL_BUTTON}>
          Save as file
        </button>
      </div>
    </div>
  );
}

function CreatePanel() {
  const key = useWorkspaceKey();
  const student = useStudents((s) => s.students.find((x) => x.id === s.activeId)?.name);
  const sets = useMaterials((s) => s.sets[key]) ?? NO_SETS;
  const busy = useMaterials((s) => s.busy);
  const { generate, differentiate, removeSet } = useMaterials.getState();

  const [kind, setKind] = useState<"worksheet" | "quiz">("worksheet");
  const [topic, setTopic] = useState("");
  const [count, setCount] = useState(8);
  const [level, setLevel] = useState<MaterialLevel>("standard");
  const [notes, setNotes] = useState("");
  const [useInfo, setUseInfo] = useState(true);
  const [selected, setSelected] = useState<string>();
  const [version, setVersion] = useState<Version>("standard");

  const current = sets.find((s) => s.id === selected) ?? sets[0];
  const shown = current ? (version !== "standard" ? current[version] : undefined) ?? current.standard : undefined;

  async function make() {
    const id = await generate({ kind, topic: topic.trim(), count, level, notes, useStudentInfo: useInfo });
    if (id) {
      setSelected(id);
      setVersion("standard");
    }
  }

  return (
    <>
      <form
        className={`${CARD} space-y-3`}
        onSubmit={(e) => {
          e.preventDefault();
          void make();
        }}
      >
        <div className="grid grid-cols-[9rem_1fr] gap-3">
          <div>
            <Label>Make a</Label>
            <select
              className={FIELD}
              value={kind}
              onChange={(e) => {
                const k = e.target.value as "worksheet" | "quiz";
                setKind(k);
                setCount(k === "quiz" ? 5 : 8);
              }}
            >
              <option value="worksheet">Worksheet</option>
              <option value="quiz">Quiz</option>
            </select>
          </div>
          <div>
            <Label>Topic</Label>
            <input className={FIELD} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. Equations with brackets and negatives" />
          </div>
        </div>
        <div className="grid grid-cols-[6rem_9rem_1fr] gap-3">
          <div>
            <Label>Questions</Label>
            <input type="number" min={1} max={40} className={FIELD} value={count} onChange={(e) => setCount(Math.min(40, Math.max(1, Number(e.target.value) || 1)))} />
          </div>
          <div>
            <Label>Level</Label>
            <select className={FIELD} value={level} onChange={(e) => setLevel(e.target.value as MaterialLevel)}>
              <option value="support">Support</option>
              <option value="standard">Standard</option>
              <option value="stretch">Stretch</option>
            </select>
          </div>
          <div>
            <Label>Anything else</Label>
            <input className={FIELD} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. include two word problems" />
          </div>
        </div>
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={useInfo} onChange={(e) => setUseInfo(e.target.checked)} className="size-4" />
            Use {student ? `${student}'s` : "this workspace's"} files and lesson log
          </label>
          <button type="submit" disabled={!topic.trim() || busy.generate} className="btn-primary disabled:cursor-not-allowed disabled:opacity-45">
            {busy.generate ? "Writing…" : `Make ${kind}`}
          </button>
        </div>
        {busy.generate && <Spinner label="Writing your questions…" />}
      </form>

      {sets.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {sets.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setSelected(s.id);
                setVersion("standard");
              }}
              aria-pressed={s.id === current?.id}
              className={`rounded-full border px-3 py-0.5 text-xs ${s.id === current?.id ? "border-accent bg-accent text-accent-contrast" : "border-line bg-raised hover:border-accent hover:text-accent"}`}
            >
              {s.kind === "quiz" ? "Quiz" : "Worksheet"}: {s.topic}
            </button>
          ))}
        </div>
      )}

      {current && shown && (
        <>
          <div className="flex items-center justify-between gap-3">
            <div role="tablist" className="flex border border-line">
              {VERSIONS.map((v, i) => {
                const available = v.id === "standard" || Boolean(current[v.id]);
                return (
                  <button
                    key={v.id}
                    type="button"
                    role="tab"
                    aria-selected={version === v.id}
                    disabled={!available}
                    onClick={() => setVersion(v.id)}
                    className={`px-4 py-1.5 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-40 ${i > 0 ? "border-l border-line" : ""} ${version === v.id ? "bg-surface text-ink" : "bg-panel text-muted hover:text-ink"}`}
                  >
                    {v.label}
                  </button>
                );
              })}
            </div>
            <div className="flex gap-2">
              {!current.support && (
                <button type="button" disabled={busy.differentiate} onClick={() => void differentiate(current.id)} className={SMALL_BUTTON}>
                  {busy.differentiate ? "Writing versions…" : "Make support & stretch versions"}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  removeSet(current.id);
                  setSelected(undefined);
                }}
                className="border border-line px-3 py-1.5 text-sm text-muted hover:text-red-500"
              >
                Delete
              </button>
            </div>
          </div>
          {busy.differentiate && <Spinner label="Writing an easier and a harder version…" />}
          <MaterialView material={shown} version={version} />
        </>
      )}
    </>
  );
}

const TABS = [
  { id: "create", label: "Worksheets & quizzes" },
  { id: "mark", label: "Mark work" },
] as const;

/** Tutor Prep's Making Materials: worksheets, quizzes and support/stretch versions, plus marking a student's work. */
export function MaterialsBoard() {
  const student = useStudents((s) => s.students.find((x) => x.id === s.activeId)?.name);
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("create");

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-3xl space-y-5 px-6 py-8">
        <BoardHeader
          badge="Materials"
          title={student ? `Materials for ${student}` : "Materials"}
          note={student ? undefined : "Pick a student on the left to pitch things at them and keep their work separate."}
        />
        <div role="tablist" className="flex border border-line">
          {TABS.map((t, i) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`flex-1 px-3 py-2 text-sm font-medium ${i > 0 ? "border-l border-line" : ""} ${tab === t.id ? "bg-surface text-ink" : "bg-panel text-muted hover:text-ink"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        {tab === "create" ? <CreatePanel /> : <MarkWorkPanel />}
      </div>
    </div>
  );
}

