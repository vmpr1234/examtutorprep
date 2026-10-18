import { useEffect, useState } from "react";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { Conversation } from "./components/Conversation";
import { DocumentPicker } from "./components/DocumentPicker";
import { DocumentSidebar } from "./components/DocumentSidebar";
import { MarkingBar } from "./components/MarkingBar";
import { MarkingModeButton } from "./components/MarkingModeButton";
import { MessageBox } from "./components/MessageBox";
import { SettingsDialog } from "./components/SettingsDialog";
import { Toasts } from "./components/Toasts";
import { UploadIcon } from "./components/icons";
import { useChat } from "./store/chat";
import { useDocuments } from "./store/documents";
import { useMarking } from "./store/marking";
import { useSettings } from "./store/settings";

type Confirm = "finish" | "exit";

export default function App() {
  const { messages, activeRequestId, send, cancel, handleEvent } = useChat();
  const { docs, pickAndUpload, uploadFiles } = useDocuments();
  const { hasApiKey, dialogOpen, load, openDialog } = useSettings();
  const marking = useMarking();
  const [draft, setDraft] = useState<{ text: string }>();
  const [confirm, setConfirm] = useState<Confirm>();
  const dragging = useFileDrop(uploadFiles);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => window.api.chat.onEvent(handleEvent), [handleEvent]);

  function onSend(text: string) {
    if (!hasApiKey) return openDialog();
    void send(text);
  }

  function toggleMarking() {
    if (!marking.active) {
      if (!hasApiKey) return openDialog();
      return marking.enter();
    }
    // Leaving mid-exam loses the session, so check first.
    const phase = marking.session?.phase;
    if (phase && phase !== "done" && phase !== "preparing") setConfirm("exit");
    else marking.exit();
  }

  const phase = marking.session?.phase;

  return (
    <div className="flex h-full">
      <DocumentSidebar />

      <main className="flex min-w-0 flex-1 flex-col">
        {marking.active && <MarkingBar onFinish={() => setConfirm("finish")} />}

        <Conversation
          messages={messages}
          feed={marking.feed}
          markingActive={marking.active}
          livePanelKey={`${phase}:${marking.session?.position}`}
          hasDocuments={docs.length > 0}
          onSuggestion={(text) => setDraft({ text })}
          onExitMarking={marking.exit}
        />

        <div className="mx-auto w-full max-w-3xl px-6 pb-5">
          <MessageBox
            busy={Boolean(activeRequestId)}
            onSend={onSend}
            onStop={cancel}
            onAttach={() => void pickAndUpload()}
            draft={draft}
            placeholder={marking.active ? "Ask a side question… (this won't submit an answer)" : undefined}
          />
          <div className="mt-3 flex justify-center">
            <MarkingModeButton hasDocuments={docs.length > 0} active={marking.active} onToggle={toggleMarking} />
          </div>
        </div>
      </main>

      {dragging && (
        <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center bg-canvas/80 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-accent px-16 py-12 text-accent">
            <UploadIcon width={36} height={36} />
            <span className="text-lg font-medium">Drop files to upload</span>
            <span className="text-sm text-muted">PDF, DOCX, TXT, MD, PNG or JPG · up to 30 MB each</span>
          </div>
        </div>
      )}
      {marking.pickerOpen && <DocumentPicker />}
      {confirm === "finish" && (
        <ConfirmDialog
          title="Finish the exam?"
          body="Questions you haven't answered will score 0. You'll see your results straight away."
          confirmLabel="Finish exam"
          onConfirm={() => {
            setConfirm(undefined);
            void marking.finishExam();
          }}
          onCancel={() => setConfirm(undefined)}
        />
      )}
      {confirm === "exit" && (
        <ConfirmDialog
          title="Exit Marking Mode?"
          body="This exam won't be finished or scored. Your answers so far stay in the conversation."
          confirmLabel="Exit"
          onConfirm={() => {
            setConfirm(undefined);
            marking.exit();
          }}
          onCancel={() => setConfirm(undefined)}
        />
      )}
      {dialogOpen && <SettingsDialog />}
      <Toasts />
    </div>
  );
}

/** Window-wide drag-and-drop of files. Returns whether files are being dragged over the window. */
function useFileDrop(onFiles: (files: File[]) => void): boolean {
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    // dragenter/dragleave fire for every child element, so count them.
    let depth = 0;
    const hasFiles = (e: DragEvent) => e.dataTransfer?.types.includes("Files") ?? false;

    const onEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth++;
      setDragging(true);
    };
    const onOver = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault();
    };
    const onLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragging(false);
    };
    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setDragging(false);
      onFiles(Array.from(e.dataTransfer?.files ?? []));
    };

    window.addEventListener("dragenter", onEnter);
    window.addEventListener("dragover", onOver);
    window.addEventListener("dragleave", onLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragenter", onEnter);
      window.removeEventListener("dragover", onOver);
      window.removeEventListener("dragleave", onLeave);
      window.removeEventListener("drop", onDrop);
    };
  }, [onFiles]);

  return dragging;
}
