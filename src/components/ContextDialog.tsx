import { SECTIONS } from "../lib/sections";
import { useStudents } from "../store/students";
import { useProfile } from "../store/profile";
import { useSection } from "../store/section";
import { studentName } from "../store/students";
import { useWorkspaceKey } from "../store/workspace";
import { CloseIcon } from "./icons";
import { Modal } from "./Modal";

const FIELD =
  "mt-1.5 block max-h-56 min-h-24 w-full field-sizing-content resize-none rounded-xl border border-line bg-raised px-3 py-2 text-sm leading-6 outline-none placeholder:text-muted focus:border-accent";

/** Two editable notes for the AI in the current section. Changes save as you type. */
export function ContextDialog({ onClose }: { onClose(): void }) {
  const section = useSection((s) => s.section);
  const key = useWorkspaceKey();
  const student = useSection((s) => s.section) === "lesson" ? studentName(useStudents.getState().activeId) : undefined;
  const { focus, context, learning, setFocus, setContext, resetFocus } = useProfile();

  return (
    <Modal label="Context and focus" onClose={onClose} className="relative max-w-lg p-6">
      <button
        type="button"
        onClick={onClose}
        className="absolute top-3 right-3 rounded-md p-1 text-muted hover:bg-panel hover:text-ink"
        aria-label="Close"
        title="Close"
      >
        <CloseIcon width={18} height={18} />
      </button>

      <h2 className="text-lg font-semibold">Context and focus</h2>
      <p className="mt-0.5 text-sm text-muted">For {SECTIONS[section].label}{student ? ` · ${student}` : ""}. Changes save as you type.</p>

      <div className="mt-5 flex items-baseline justify-between">
        <label htmlFor="context" className="text-sm font-medium">
          Context
        </label>
        {(learning[key] ?? 0) > 0 && <span className="text-xs text-muted">Reading your files…</span>}
      </div>
      <textarea
        id="context"
        value={context[key] ?? ""}
        onChange={(e) => setContext(key, e.target.value)}
        placeholder="Nothing here yet. Short notes about you will appear as you upload files. You can edit or delete any of them."
        className={FIELD}
      />

      <div className="mt-5 flex items-baseline justify-between">
        <label htmlFor="focus" className="text-sm font-medium">
          AI focus
        </label>
        <button type="button" onClick={() => resetFocus(section)} className="text-xs text-muted hover:text-ink hover:underline">
          Reset to default
        </button>
      </div>
      <textarea id="focus" value={focus[section]} onChange={(e) => setFocus(section, e.target.value)} className={FIELD} />
      <p className="mt-1.5 text-xs text-muted">
        This tells the AI what its purpose is and what to focus on. The suggested extras are optional: delete any you
        don't want.
      </p>
    </Modal>
  );
}
