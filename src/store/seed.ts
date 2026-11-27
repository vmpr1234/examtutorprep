import {
  SAMPLE_CONTEXT,
  SAMPLE_FILES,
  SAMPLE_FILE_NUMBERS,
  SAMPLE_FORTNIGHT,
  SAMPLE_LOG,
  SAMPLE_MARKED_ESSAY,
  SAMPLE_MARKED_HW6,
  SAMPLE_MATERIALS,
  SAMPLE_PLAN,
  sampleDates,
} from "../lib/sampleLessons";
import { TEST_STUDENT } from "../lib/testPack";
import { normaliseMarked } from "../lib/tutor";
import { workspaceKey } from "../lib/workspace";
import { useCalendar } from "./calendar";
import { docsFor, useDocuments } from "./documents";
import { useFolders } from "./folders";
import { useLessonLog } from "./lessonLog";
import { useMaterials } from "./materials";
import { blankFortnight, blankLesson, usePlanning } from "./planning";
import { useProfile } from "./profile";
import { useSection } from "./section";
import { useStudents } from "./students";
import { useTutorView } from "./tutorView";

const SEEDED_FLAG = "sample-lessons-loaded-v1";

/**
 * Loads two made-up lessons (Maths and English) for the sample student, with a log entry, calendar slot, plan, files,
 * worksheet and marked work for each, so every Tutor Prep feature has something to show. Runs once, on the first
 * startup after it was added. `force` runs it again and only adds what's missing.
 */
export async function seedSampleLessons(force = false): Promise<void> {
  if (!force && localStorage.getItem(SEEDED_FLAG)) return;
  localStorage.setItem(SEEDED_FLAG, "1");

  const dates = sampleDates(new Date());
  const studentId = useStudents.getState().add(TEST_STUDENT);
  if (!studentId) return;
  const key = workspaceKey("lesson", studentId);

  // Files: the sample files go in as they are, with their summaries written in advance, so this never calls the AI.
  const paths = await window.api.dev.testPackPaths();
  const wanted = Object.values(SAMPLE_FILE_NUMBERS).flat();
  const have = new Set(docsFor(useDocuments.getState().docs, "lesson", studentId).map((d) => d.name));
  const pathFor = (n: string) => paths.find((p) => (p.split(/[\\/]/).pop() ?? "").startsWith(`${n}_`));
  const toAdd = wanted.flatMap((n) => {
    const path = pathFor(n);
    return path && !have.has(path.split(/[\\/]/).pop() ?? "") ? [path] : [];
  });
  await useDocuments.getState().uploadPaths(toAdd, "lesson", { ai: false });

  const docs = docsFor(useDocuments.getState().docs, "lesson", studentId);
  const idFor = (n: string) => docs.find((d) => d.name.startsWith(`${n}_`))?.id;
  for (const [n, info] of Object.entries(SAMPLE_FILES)) {
    const id = idFor(n);
    const folder = useFolders.getState().ensure(info.folder, key);
    if (id) useDocuments.getState().update(id, { summary: info.summary, usage: info.usage, folderIds: folder ? [folder] : [], analysing: false });
  }
  const idsOf = (numbers: string[]) => numbers.flatMap((n) => idFor(n) ?? []);

  // Lesson log
  const log = useLessonLog.getState();
  const logged = new Set((useLessonLog.getState().entries[key] ?? []).map((e) => e.topics));
  const addLog = (entry: typeof SAMPLE_LOG.maths, date: string, numbers: string[]) => {
    if (!logged.has(entry.topics)) log.add(key, { ...entry, date, fileIds: idsOf(numbers) });
  };
  addLog(SAMPLE_LOG.maths, dates.mathsDone, SAMPLE_FILE_NUMBERS.maths);
  addLog(SAMPLE_LOG.english, dates.englishDone, SAMPLE_FILE_NUMBERS.english);

  // Calendar: the two lessons that happened and the next of each
  const calendar = useCalendar.getState();
  const slot = (date: string, topic: string) => {
    if (!useCalendar.getState().lessons.some((l) => l.studentId === studentId && l.date === date && l.topic === topic)) {
      calendar.add({ studentId, date, time: "16:00", minutes: 60, topic });
    }
  };
  slot(dates.mathsDone, SAMPLE_LOG.maths.topics);
  slot(dates.englishDone, SAMPLE_LOG.english.topics);
  slot(dates.mathsNext, SAMPLE_PLAN.topic);
  slot(dates.englishNext, "Persuasive essay: final proofread (English)");

  // Planning: the next Maths lesson, and the next two weeks. Never overwrites a plan that's already there.
  if (!usePlanning.getState().plans[key]) {
    const short = blankLesson();
    const long = blankFortnight();
    usePlanning.setState({
      plans: {
        ...usePlanning.getState().plans,
        [key]: {
          short: {
            ...short,
            topic: SAMPLE_PLAN.topic,
            date: dates.mathsNext,
            objective: SAMPLE_PLAN.objective,
            successCriteria: SAMPLE_PLAN.successCriteria,
            materials: SAMPLE_PLAN.materials,
            phases: short.phases.map((p, i) => ({ ...p, content: SAMPLE_PLAN.phases[i] ?? "" })),
            homework: SAMPLE_PLAN.homework,
            nextTime: SAMPLE_PLAN.nextTime,
          },
          long: {
            ...long,
            ...SAMPLE_FORTNIGHT,
            weeks: [
              {
                ...long.weeks[0],
                lessons: [
                  { ...long.weeks[0].lessons[0], when: dates.mathsNext, focus: "Maths: graphs from equations", notes: "Plotting lines worksheet, support and stretch copies." },
                  { ...long.weeks[0].lessons[1], when: dates.englishNext, focus: "English: essay final proofread", notes: "Read aloud, circle linking words, check spelling." },
                ],
              },
              {
                ...long.weeks[1],
                lessons: [
                  { ...long.weeks[1].lessons[0], when: "", focus: "Maths: finding an equation from a graph", notes: "Then a short checkpoint quiz." },
                  { ...long.weeks[1].lessons[1], when: "", focus: "Maths and English: mixed revision", notes: "Brackets, probability, and one timed paragraph." },
                ],
              },
            ],
          },
        },
      },
    });
  }

  // Materials: a Maths worksheet with support and stretch versions, and an English quiz without them (to try "Make support & stretch versions")
  const sets = useMaterials.getState().sets[key] ?? [];
  const now = Date.now();
  const newSets = [
    sets.some((s) => s.topic === "Equations with brackets and negatives")
      ? undefined
      : {
          id: crypto.randomUUID(),
          createdAt: now,
          kind: "worksheet" as const,
          topic: "Equations with brackets and negatives",
          level: "standard" as const,
          ...SAMPLE_MATERIALS.maths,
        },
    sets.some((s) => s.topic === "Evidence and linking words")
      ? undefined
      : {
          id: crypto.randomUUID(),
          createdAt: now - 1,
          kind: "quiz" as const,
          topic: "Evidence and linking words",
          level: "standard" as const,
          standard: SAMPLE_MATERIALS.english,
        },
  ].flatMap((s) => s ?? []);

  // Marked work: Homework 6 and the essay draft
  const marked = useMaterials.getState().marked[key] ?? [];
  const newMarked = [
    { name: pathFor("03")?.split(/[\\/]/).pop() ?? "03_homework6_linear_equations_mia_marked.pdf", subject: "Year 8 Maths", output: SAMPLE_MARKED_HW6 },
    { name: pathFor("05")?.split(/[\\/]/).pop() ?? "05_english_persuasive_essay_draft.txt", subject: "Year 8 English", output: SAMPLE_MARKED_ESSAY },
  ]
    .filter((m) => !marked.some((x) => x.docName === m.name))
    .map((m) => normaliseMarked(m.output, { docName: m.name, subject: m.subject }, () => crypto.randomUUID()));

  useMaterials.setState({
    sets: { ...useMaterials.getState().sets, [key]: [...newSets, ...sets] },
    marked: { ...useMaterials.getState().marked, [key]: [...newMarked, ...marked] },
  });

  // Notes about her, as the AI would pick up from the files
  if (!(useProfile.getState().context[key] ?? "").trim()) {
    useProfile.getState().setContext(key, SAMPLE_CONTEXT.map((f) => `- ${f}`).join("\n"));
  }

  // Land on her workspace so the new data is right there.
  useSection.getState().setSection("lesson");
  useStudents.getState().select(studentId);
  useTutorView.getState().go("chat");
}
