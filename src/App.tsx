import { useEffect, useState, type DragEvent } from "react";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { Conversation } from "./components/Conversation";
import { DocumentPicker } from "./components/DocumentPicker";
import { DocumentSidebar } from "./components/DocumentSidebar";
import { FileDialog } from "./components/FileDialog";
import { MarkingBar } from "./components/MarkingBar";
import { MarkingModeButton } from "./components/MarkingModeButton";
import { MessageBox } from "./components/MessageBox";
import { CalendarBoard } from "./components/CalendarBoard";
import { LessonLogBoard } from "./components/LessonLogBoard";
import { MaterialsBoard } from "./components/MaterialsBoard";
import { ModeButton } from "./components/ModeButton";
import { PlanningBoard } from "./components/PlanningBoard";
import { SettingsDialog } from "./components/SettingsDialog";
import { Toasts } from "./components/Toasts";
import { UploadIcon } from "./components/icons";
import { useChat } from "./store/chat";
import { useDocuments, useSectionDocs } from "./store/documents";
import { useMarking } from "./store/marking";
import { seedSampleLessons } from "./store/seed";
import { useTutorView, type TutorView } from "./store/tutorView";
import { useSection } from "./store/section";
import { useSettings } from "./store/settings";

const CONFIRMS = {
  finish: {
    title: "Finish the exam?",
    body: "Questions you haven't answered will score 0. You'll see your results straight away.",
    confirmLabel: "Finish exam",
  },
  exit: {
    title: "Exit Marking Mode?",
    body: "This exam won't be finished or scored. Your answers so far stay in the conversation.",
    confirmLabel: "Exit",
  },
};

const hasFiles = (e: DragEvent) => e.dataTransfer.types.includes("Files");

export default function App() {
  const hasDocuments = useSectionDocs().length > 0;
  const section = useSection((s) => s.section);
  const uploadFiles = useDocuments((s) => s.uploadFiles);
  const { hasApiKey, dialogOpen, load, openDialog } = useSettings();
  const session = useMarking((s) => s.session);
  const pickerOpen = useMarking((s) => s.pickerOpen);
  const { enter, exit, finishExam } = useMarking.getState(); // actions never change
  const tutorView = useTutorView((s) => s.view);
  const toggleTutorView = useTutorView((s) => s.toggle);
  const view: TutorView = section === "lesson" ? tutorView : "chat";
  const [confirm, setConfirm] = useState<keyof typeof CONFIRMS>();
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    void load();
  }, [load]);

  // Bring back the files saved last time. In development builds only, then load the sample lessons once;
  // an installed app never adds a made-up student.
  useEffect(() => {
    void useDocuments
      .getState()
      .hydrate()
      .then(() => (import.meta.env.DEV ? seedSampleLessons() : undefined));
  }, []);

  useEffect(() => window.api.chat.onEvent(useChat.getState().handleEvent), []);

  function toggleMarking() {
    if (!session) return hasApiKey ? enter() : openDialog();
    // Leaving mid-exam loses the session, so check first.
    if (session.phase === "done" || session.phase === "preparing") exit();
    else setConfirm("exit");
  }

  return (
    <div className="flex h-full" onDragOver={(e) => hasFiles(e) && (e.preventDefault(), setDragging(true))}>
      <DocumentSidebar />

      <main className="flex min-w-0 flex-1 flex-col">
        {section === "exam" && session && <MarkingBar onFinish={() => setConfirm("finish")} />}
        {view === "plan" ? <PlanningBoard /> : view === "log" ? <LessonLogBoard /> : view === "calendar" ? <CalendarBoard /> : view === "materials" ? <MaterialsBoard /> : <Conversation />}

        <div className="mx-auto w-full max-w-3xl px-6 pb-5">
          {view === "chat" && <MessageBox />}
          {section === "exam" && (
            <div className="mt-3 flex justify-center">
              <MarkingModeButton hasDocuments={hasDocuments} active={Boolean(session)} onToggle={toggleMarking} />
            </div>
          )}
          {section === "lesson" && (
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <ModeButton label="Planning Mode" active={view === "plan"} onToggle={() => toggleTutorView("plan")} />
              <ModeButton label="Lesson Log" active={view === "log"} onToggle={() => toggleTutorView("log")} />
              <ModeButton label="Calendar" active={view === "calendar"} onToggle={() => toggleTutorView("calendar")} />
              <ModeButton label="Materials" active={view === "materials"} onToggle={() => toggleTutorView("materials")} />
            </div>
          )}
        </div>
      </main>

      {/* Once files are dragged over the window this covers it, so it alone sees the drop (and the leave). */}
      {dragging && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-canvas/80 backdrop-blur-sm"
          onDragOver={(e) => e.preventDefault()}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            void uploadFiles(Array.from(e.dataTransfer.files), section);
          }}
        >
          <div className="pointer-events-none flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-accent px-16 py-12 text-accent">
            <UploadIcon width={36} height={36} />
            <span className="text-lg font-medium">Drop files to upload</span>
            <span className="text-sm text-muted">PDF, DOCX, TXT, MD, PNG or JPG · up to 30 MB each</span>
          </div>
        </div>
      )}
      {pickerOpen && <DocumentPicker />}
      {confirm && (
        <ConfirmDialog
          {...CONFIRMS[confirm]}
          onConfirm={() => {
            setConfirm(undefined);
            (confirm === "finish" ? finishExam : exit)();
          }}
          onCancel={() => setConfirm(undefined)}
        />
      )}
      <FileDialog />
      {dialogOpen && <SettingsDialog />}
      <Toasts />
    </div>
  );
}
