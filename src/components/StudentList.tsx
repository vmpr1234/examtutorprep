import { useState } from "react";
import { useStudents } from "../store/students";
import { deleteStudent } from "../store/workspace";
import { ConfirmDialog } from "./ConfirmDialog";
import { CloseIcon, PlusIcon } from "./icons";

/** The students under Tutor Prep. Each one is a separate workspace: files, chat, notes and plans never cross over. */
export function StudentList() {
  const { students, activeId, select, add } = useStudents();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [removing, setRemoving] = useState<string>();

  function submit() {
    add(name);
    setName("");
    setAdding(false);
  }

  const row = (selected: boolean) =>
    `group flex items-center gap-2 px-4 py-1.5 text-sm ${selected ? "bg-surface font-medium text-ink" : "text-muted hover:bg-raised hover:text-ink"}`;

  return (
    <div className="border-b border-line py-2">
      <div className="flex items-center justify-between px-4 pb-1">
        <h2 className="eyebrow text-muted">Students</h2>
        <button type="button" onClick={() => setAdding(true)} className="rounded-md p-1 text-muted hover:bg-raised hover:text-ink" aria-label="Add student" title="Add student">
          <PlusIcon width={14} height={14} />
        </button>
      </div>

      <button type="button" onClick={() => select(undefined)} className={`${row(!activeId)} w-full text-left`}>
        General <span className="text-xs font-normal text-muted">(no student)</span>
      </button>
      {students.map((s) => (
        <div key={s.id} className={row(s.id === activeId)}>
          <button type="button" onClick={() => select(s.id)} className="min-w-0 flex-1 truncate text-left">
            {s.name}
          </button>
          <button
            type="button"
            onClick={() => setRemoving(s.id)}
            className="shrink-0 rounded-md p-0.5 text-muted opacity-0 hover:text-ink focus-visible:opacity-100 group-hover:opacity-100"
            aria-label={`Remove ${s.name}`}
            title="Remove student"
          >
            <CloseIcon width={14} height={14} />
          </button>
        </div>
      ))}

      {adding && (
        <form
          className="px-3 pt-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => !name.trim() && setAdding(false)}
            onKeyDown={(e) => e.key === "Escape" && setAdding(false)}
            placeholder="Student's name, then Enter"
            aria-label="Student's name"
            className="w-full border border-line bg-surface px-2.5 py-1.5 text-sm outline-none placeholder:text-muted focus:border-muted/60"
          />
        </form>
      )}

      {removing && (
        <ConfirmDialog
          title={`Remove ${students.find((s) => s.id === removing)?.name}?`}
          body="Their files, folders, chat, notes and plans are deleted. This can't be undone."
          confirmLabel="Remove student"
          onConfirm={() => {
            void deleteStudent(removing);
            setRemoving(undefined);
          }}
          onCancel={() => setRemoving(undefined)}
        />
      )}
    </div>
  );
}
