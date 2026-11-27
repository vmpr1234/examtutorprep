import { useState } from "react";
import { SECTIONS } from "../lib/sections";
import type { Section } from "../lib/types";
import { useDocuments, useSectionDocs, type Doc } from "../store/documents";
import { useFolders } from "../store/folders";
import { useSection } from "../store/section";
import { useSettings } from "../store/settings";
import { useStudents } from "../store/students";
import { useWorkspaceKey } from "../store/workspace";
import { ContextDialog } from "./ContextDialog";
import { DocumentCard } from "./DocumentCard";
import { ChevronIcon, FolderIcon, GearIcon, PlusIcon, SlidersIcon } from "./icons";
import { SectionTabs } from "./SectionTabs";
import { Spinner } from "./Spinner";
import { StudentList } from "./StudentList";

const QUIET_BUTTON = "flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-muted hover:bg-raised hover:text-ink";

export function DocumentSidebar() {
  const docs = useSectionDocs();
  const section = useSection((s) => s.section);
  const key = useWorkspaceKey();
  const studentName = useStudents((s) => (section === "lesson" ? s.students.find((x) => x.id === s.activeId)?.name : undefined));
  const allFolders = useFolders((s) => s.folders);
  const folders = allFolders.filter((f) => f.scope === key);
  const { uploading, pickAndUpload, removeFrom, openDialog, removeFolderEverywhere } = useDocuments();
  const openSettings = useSettings((s) => s.openDialog);
  const [contextOpen, setContextOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [newFolder, setNewFolder] = useState<string>();

  const folderIds = new Set(folders.map((f) => f.id));
  const unfiled = docs.filter((d) => !d.folderIds.some((id) => folderIds.has(id)));

  function toggle(id: string) {
    const next = new Set(collapsed);
    if (!next.delete(id)) next.add(id);
    setCollapsed(next);
  }

  const card = (doc: Doc, from: Section) => (
    <DocumentCard key={doc.id} doc={doc} onOpen={() => openDialog([doc.id])} onRemove={() => void removeFrom(doc.id, from)} />
  );

  return (
    <aside className="flex w-72 shrink-0 flex-col border-r border-line bg-panel">
      <SectionTabs />
      {section === "lesson" && <StudentList />}

      <div className="flex items-center justify-between px-4 pt-5 pb-3">
        <h2 className="eyebrow min-w-0 truncate text-muted">Documents{studentName ? ` · ${studentName}` : ""}</h2>
        <button
          type="button"
          onClick={() => setNewFolder("")}
          className="flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-xs text-muted hover:bg-raised hover:text-ink"
          title="New folder"
        >
          <FolderIcon width={14} height={14} />
          New folder
        </button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto px-3 pb-3">
        {newFolder !== undefined && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              useFolders.getState().ensure(newFolder, key);
              setNewFolder(undefined);
            }}
          >
            <input
              autoFocus
              value={newFolder}
              onChange={(e) => setNewFolder(e.target.value)}
              onBlur={() => setNewFolder(undefined)}
              onKeyDown={(e) => e.key === "Escape" && setNewFolder(undefined)}
              placeholder="Folder name, then Enter"
              aria-label="Folder name"
              className="w-full border border-line bg-surface px-2.5 py-1.5 text-sm outline-none placeholder:text-muted focus:border-muted/60"
            />
          </form>
        )}

        {docs.length === 0 && folders.length === 0 && uploading === 0 && (
          <p className="px-1 text-sm leading-relaxed text-muted">{SECTIONS[section].emptyDocuments}</p>
        )}

        {folders.map((f) => {
          const inFolder = docs.filter((d) => d.folderIds.includes(f.id));
          const open = !collapsed.has(f.id);
          return (
            <div key={f.id}>
              <div className="group flex items-center gap-1.5 text-sm font-medium">
                <button
                  type="button"
                  onClick={() => toggle(f.id)}
                  className="flex min-w-0 flex-1 items-center gap-1.5 py-1 text-left hover:text-accent"
                  aria-expanded={open}
                >
                  <ChevronIcon width={14} height={14} className={`shrink-0 transition-transform ${open ? "rotate-90" : ""}`} />
                  <FolderIcon width={15} height={15} className="shrink-0 text-muted" />
                  <span className="truncate">{f.name}</span>
                  <span className="text-xs font-normal text-muted">{inFolder.length}</span>
                </button>
                <button
                  type="button"
                  onClick={() => removeFolderEverywhere(f.id)}
                  className="shrink-0 px-1 text-xs text-muted opacity-0 hover:text-ink focus-visible:opacity-100 group-hover:opacity-100"
                  title="Delete folder (files are kept)"
                  aria-label={`Delete folder ${f.name}`}
                >
                  Delete
                </button>
              </div>
              {open && (
                <div className="mt-1 space-y-2 border-l border-line pl-2.5">
                  {inFolder.length === 0 && <p className="py-1 text-xs text-muted">Empty. Click a file to add it here.</p>}
                  {inFolder.map((d) => card(d, section))}
                </div>
              )}
            </div>
          );
        })}

        {unfiled.length > 0 && (
          <div className="space-y-2">
            {folders.length > 0 && <div className="eyebrow pt-1 text-muted">Unfiled</div>}
            {unfiled.map((d) => card(d, section))}
          </div>
        )}

        {uploading > 0 && (
          <div className="rounded-xl border border-dashed border-line px-3 py-3">
            <Spinner label={`Reading ${uploading > 1 ? `${uploading} files` : "file"}…`} />
          </div>
        )}
      </div>

      <div className="space-y-2 border-t border-line p-3">
        <button
          type="button"
          onClick={() => void pickAndUpload(section)}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-line bg-raised px-3 py-2 text-sm font-medium shadow-sm hover:border-accent hover:text-accent"
        >
          <PlusIcon width={16} height={16} />
          Upload
        </button>
        <div className="flex items-center gap-1">
          <button type="button" onClick={openSettings} className={QUIET_BUTTON}>
            <GearIcon width={16} height={16} />
            Settings
          </button>
          <button type="button" onClick={() => setContextOpen(true)} className={QUIET_BUTTON}>
            <SlidersIcon width={16} height={16} />
            Context and focus
          </button>
        </div>
      </div>

      {contextOpen && <ContextDialog onClose={() => setContextOpen(false)} />}
    </aside>
  );
}
