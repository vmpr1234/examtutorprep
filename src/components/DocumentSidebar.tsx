import { useDocuments } from "../store/documents";
import { useSettings } from "../store/settings";
import { DocumentCard } from "./DocumentCard";
import { GearIcon, PlusIcon } from "./icons";

export function DocumentSidebar() {
  const { docs, uploading, pickAndUpload, remove } = useDocuments();
  const openSettings = useSettings((s) => s.openDialog);

  return (
    <aside className="flex w-72 shrink-0 flex-col border-r border-line bg-panel">
      <div className="px-4 pt-5 pb-3">
        <h2 className="text-xs font-semibold tracking-wider text-muted uppercase">Documents</h2>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto px-3 pb-3">
        {docs.length === 0 && uploading === 0 && (
          <p className="px-1 text-sm leading-relaxed text-muted">
            Upload past papers, practice exams or notes. You can also drag files onto the window.
          </p>
        )}
        {docs.map((doc) => (
          <DocumentCard key={doc.id} doc={doc} onRemove={() => void remove(doc.id)} />
        ))}
        {uploading > 0 && (
          <div className="flex items-center gap-3 rounded-xl border border-dashed border-line px-3 py-3 text-sm text-muted">
            <span className="size-4 animate-spin rounded-full border-2 border-line border-t-accent" />
            Reading {uploading > 1 ? `${uploading} files` : "file"}…
          </div>
        )}
      </div>

      <div className="space-y-2 border-t border-line p-3">
        <button
          type="button"
          onClick={() => void pickAndUpload()}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-line bg-raised px-3 py-2 text-sm font-medium shadow-sm hover:border-accent hover:text-accent"
        >
          <PlusIcon width={16} height={16} />
          Upload
        </button>
        <button
          type="button"
          onClick={openSettings}
          className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-muted hover:bg-raised hover:text-ink"
        >
          <GearIcon width={16} height={16} />
          Settings
        </button>
      </div>
    </aside>
  );
}
