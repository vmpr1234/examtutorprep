import { workspaceKey } from "../lib/workspace";
import { useCalendar } from "./calendar";
import { useDocuments } from "./documents";
import { useFeed } from "./feed";
import { useFolders } from "./folders";
import { useLessonLog } from "./lessonLog";
import { useMaterials } from "./materials";
import { usePlanning } from "./planning";
import { useProfile } from "./profile";
import { useSection } from "./section";
import { useStudents } from "./students";

/** The key of the workspace that's showing. */
export function useWorkspaceKey(): string {
  const section = useSection((s) => s.section);
  const studentId = useStudents((s) => s.activeId);
  return workspaceKey(section, studentId);
}

export function currentWorkspaceKey(): string {
  return workspaceKey(useSection.getState().section, useStudents.getState().activeId);
}

/** Removes a student and everything that belonged to them: files, folders, conversation, notes and plans. */
export async function deleteStudent(id: string): Promise<void> {
  const key = workspaceKey("lesson", id);
  await useDocuments.getState().dropStudent(id);
  useFolders.getState().removeScope(key);
  useFeed.getState().clear(key);
  useProfile.getState().clearContext(key);
  usePlanning.getState().clear(key);
  useLessonLog.getState().clear(key);
  useMaterials.getState().clear(key);
  useCalendar.getState().removeStudent(id);
  const students = useStudents.getState();
  useStudents.setState({
    students: students.students.filter((s) => s.id !== id),
    activeId: students.activeId === id ? undefined : students.activeId,
  });
}
