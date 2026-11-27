import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface PlanPhase {
  id: string;
  name: string;
  /** Prompt shown as the placeholder, so the tutor knows what belongs here. */
  hint: string;
  minutes: number;
  content: string;
}

/** Short term: the next lesson. */
export interface LessonPlan {
  topic: string;
  date: string;
  duration: number;
  objective: string;
  successCriteria: string;
  materials: string;
  phases: PlanPhase[];
  homework: string;
  nextTime: string;
}

export interface PlannedLesson {
  id: string;
  when: string;
  focus: string;
  notes: string;
}

export interface PlanWeek {
  id: string;
  label: string;
  lessons: PlannedLesson[];
}

/** Long term: the next two weeks. */
export interface FortnightPlan {
  goals: string;
  topics: string;
  weeks: PlanWeek[];
  checkpoint: string;
  watch: string;
}

export interface PlanSet {
  short: LessonPlan;
  long: FortnightPlan;
}

export type PlanTab = "short" | "long";

let counter = 0;
const newId = () => `p${Date.now().toString(36)}${counter++}`;

/**
 * The layout most tutoring guides converge on: a clear objective, a short retrieval starter,
 * teach → guided → independent practice, an exit check, then homework and notes for next time.
 */
export function blankLesson(): LessonPlan {
  const phase = (name: string, minutes: number, hint: string): PlanPhase => ({ id: newId(), name, hint, minutes, content: "" });
  return {
    topic: "",
    date: new Date().toISOString().slice(0, 10),
    duration: 60,
    objective: "",
    successCriteria: "",
    materials: "",
    phases: [
      phase("Check-in & recap", 5, "How are they feeling? Any homework questions or school updates?"),
      phase("Starter", 5, "A quick retrieval task on last lesson's content…"),
      phase("Teach", 15, "New idea or skill: explanation, worked example, key questions to ask…"),
      phase("Practice", 20, "Guided questions first, then independent. Include a stretch and a support task…"),
      phase("Exit check", 10, "A few questions to show whether the objective was met…"),
      phase("Wrap-up", 5, "Recap, what went well, set homework."),
    ],
    homework: "",
    nextTime: "",
  };
}

const lessonRow = (): PlannedLesson => ({ id: newId(), when: "", focus: "", notes: "" });

export function blankFortnight(): FortnightPlan {
  return {
    goals: "",
    topics: "",
    weeks: [1, 2].map((n) => ({ id: newId(), label: `Week ${n}`, lessons: [lessonRow(), lessonRow()] })),
    checkpoint: "",
    watch: "",
  };
}

export const blankPlanSet = (): PlanSet => ({ short: blankLesson(), long: blankFortnight() });

/** What a workspace with no plan yet shows. Never mutated: edits copy it first. */
export const EMPTY_PLANS: PlanSet = blankPlanSet();

interface PlanningState {
  tab: PlanTab;
  /** One set of plans per workspace, so each student's stay separate. */
  plans: Record<string, PlanSet>;
  setTab(tab: PlanTab): void;
  updateShort(key: string, patch: Partial<Omit<LessonPlan, "phases">>): void;
  updatePhase(key: string, id: string, patch: Partial<Omit<PlanPhase, "id">>): void;
  addPhase(key: string): void;
  removePhase(key: string, id: string): void;
  updateLong(key: string, patch: Partial<Omit<FortnightPlan, "weeks">>): void;
  updateLesson(key: string, weekId: string, id: string, patch: Partial<Omit<PlannedLesson, "id">>): void;
  addLesson(key: string, weekId: string): void;
  removeLesson(key: string, weekId: string, id: string): void;
  reset(key: string, tab: PlanTab): void;
  clear(key: string): void;
}

export const usePlanning = create<PlanningState>()(
  persist(
    (set, get) => {
      const edit = (key: string, change: (plans: PlanSet) => PlanSet) =>
        set({ plans: { ...get().plans, [key]: change(get().plans[key] ?? EMPTY_PLANS) } });
      const editWeek = (key: string, weekId: string, change: (w: PlanWeek) => PlanWeek) =>
        edit(key, (p) => ({ ...p, long: { ...p.long, weeks: p.long.weeks.map((w) => (w.id === weekId ? change(w) : w)) } }));

      return {
        tab: "short",
        plans: {},
        setTab: (tab) => set({ tab }),
        updateShort: (key, patch) => edit(key, (p) => ({ ...p, short: { ...p.short, ...patch } })),
        updatePhase: (key, id, patch) =>
          edit(key, (p) => ({ ...p, short: { ...p.short, phases: p.short.phases.map((x) => (x.id === id ? { ...x, ...patch } : x)) } })),
        addPhase: (key) =>
          edit(key, (p) => ({
            ...p,
            short: {
              ...p.short,
              phases: [...p.short.phases, { id: newId(), name: "New section", hint: "What happens here?", minutes: 5, content: "" }],
            },
          })),
        removePhase: (key, id) => edit(key, (p) => ({ ...p, short: { ...p.short, phases: p.short.phases.filter((x) => x.id !== id) } })),
        updateLong: (key, patch) => edit(key, (p) => ({ ...p, long: { ...p.long, ...patch } })),
        updateLesson: (key, weekId, id, patch) =>
          editWeek(key, weekId, (w) => ({ ...w, lessons: w.lessons.map((l) => (l.id === id ? { ...l, ...patch } : l)) })),
        addLesson: (key, weekId) => editWeek(key, weekId, (w) => ({ ...w, lessons: [...w.lessons, lessonRow()] })),
        removeLesson: (key, weekId, id) => editWeek(key, weekId, (w) => ({ ...w, lessons: w.lessons.filter((l) => l.id !== id) })),
        reset: (key, tab) => edit(key, (p) => (tab === "short" ? { ...p, short: blankLesson() } : { ...p, long: blankFortnight() })),
        clear(key) {
          const { [key]: _gone, ...rest } = get().plans;
          set({ plans: rest });
        },
      };
    },
    { name: "planning-v2", partialize: (s) => ({ plans: s.plans }) },
  ),
);
