import { TEST_LOG, TEST_STUDENT, testLessons } from "../lib/testPack";
import { workspaceKey } from "../lib/workspace";
import { useCalendar } from "./calendar";
import { docsFor, useDocuments } from "./documents";
import { useLessonLog } from "./lessonLog";
import { useSection } from "./section";
import { useStudents } from "./students";
import { useToasts } from "./toasts";
import { useTutorView } from "./tutorView";

/**
 * Sets up the sample student: adds her, fills her lesson log and calendar, and uploads the sample files through
 * the normal upload path, so the real sorting, summaries and notes run on them. Safe to run again.
 */
export async function loadTestPack(): Promise<void> {
  const paths = await window.api.dev.testPackPaths();
  if (paths.length === 0) {
    useToasts.getState().push("The sample files weren't found (testdata/tutor-prep).");
    return;
  }

  const studentId = useStudents.getState().add(TEST_STUDENT);
  if (!studentId) return;
  const key = workspaceKey("lesson", studentId);
  useSection.getState().setSection("lesson");
  useTutorView.getState().go("chat");

  if ((useLessonLog.getState().entries[key] ?? []).length === 0) {
    for (const entry of TEST_LOG) useLessonLog.getState().add(key, entry);
  }
  if (!useCalendar.getState().lessons.some((l) => l.studentId === studentId)) {
    for (const lesson of testLessons(new Date())) useCalendar.getState().add({ ...lesson, studentId });
  }

  const have = new Set(docsFor(useDocuments.getState().docs, "lesson", studentId).map((d) => d.name));
  const fresh = paths.filter((p) => !have.has(p.split(/[\\/]/).pop() ?? p));
  await useDocuments.getState().uploadPaths(fresh, "lesson");
}
