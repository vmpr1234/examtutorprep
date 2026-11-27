import { useState, type FormEvent } from "react";
import { useDocuments } from "../store/documents";
import { useProfile } from "../store/profile";
import { seedSampleLessons } from "../store/seed";
import { useSettings } from "../store/settings";
import { loadTestPack } from "../store/testPack";
import { ConfirmDialog } from "./ConfirmDialog";
import { Modal } from "./Modal";

export function SettingsDialog() {
  const { hasApiKey, saveKey, clearKey, closeDialog } = useSettings();
  const [key, setKey] = useState("");
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const { name, setName } = useProfile();
  const fileCount = useDocuments((s) => s.docs.length);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!key.trim()) return;
    setSaving(true);
    setError(undefined);
    const message = await saveKey(key);
    setSaving(false);
    if (message) setError(message);
    else setKey("");
  }

  return (
    // Without a saved key the dialog can't be dismissed: the app needs one.
    <Modal label="Settings" onClose={hasApiKey ? closeDialog : undefined} className="max-w-md">
      <form onSubmit={onSubmit} className="p-6">
        <h2 className="text-lg font-semibold">{hasApiKey ? "Settings" : "Welcome to Exam Prep Assistant"}</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {hasApiKey
            ? "An API key is saved. Enter a new one to replace it."
            : "Enter your Anthropic API key to get started. It's encrypted with your operating system's secure storage and stays on this computer."}{" "}
          You can create a key in the{" "}
          <a
            href="https://console.anthropic.com/settings/keys"
            target="_blank"
            rel="noreferrer"
            className="text-accent underline"
          >
            Anthropic Console
          </a>
          .
        </p>

        <label className="mt-5 block text-sm font-medium" htmlFor="api-key">
          API key
        </label>
        <input
          id="api-key"
          type="password"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder="sk-ant-…"
          autoFocus
          autoComplete="off"
          spellCheck={false}
          className="mt-1.5 w-full rounded-xl border border-line bg-raised px-3 py-2 font-mono text-sm outline-none focus:border-accent"
        />
        {error && <p className="mt-2 text-sm text-danger">{error}</p>}

        <label className="mt-5 block text-sm font-medium" htmlFor="user-name">
          Your name <span className="font-normal text-muted">(optional, used in the Tutor Prep greeting)</span>
        </label>
        <input
          id="user-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="mt-1.5 w-full rounded-xl border border-line bg-raised px-3 py-2 text-sm outline-none focus:border-accent"
        />

        <div className="mt-5 border border-line p-3">
          <div className="text-sm font-medium">Saved files</div>
          <p className="mt-0.5 text-xs leading-relaxed text-muted">
            Uploaded files are saved on this computer, so they are here next time you open the app.{" "}
            {fileCount > 0 ? `${fileCount} saved.` : "None saved yet."}
          </p>
          <button
            type="button"
            disabled={fileCount === 0}
            onClick={() => setConfirmDelete(true)}
            className="mt-2 border border-line bg-raised px-3 py-1.5 text-sm text-danger hover:border-danger disabled:cursor-not-allowed disabled:opacity-45"
          >
            Delete all uploaded files
          </button>
        </div>

        {import.meta.env.DEV && hasApiKey && (
          <div className="mt-5 border border-dashed border-line p-3">
            <div className="text-sm font-medium">Testing (development only)</div>
            <p className="mt-0.5 text-xs leading-relaxed text-muted">
              Adds the fake student Mia Hartley with her lesson log, calendar and the 10 sample files from testdata/tutor-prep. Safe to run again.
            </p>
            <button
              type="button"
              onClick={() => {
                closeDialog();
                void loadTestPack();
              }}
              className="mt-2 border border-line bg-raised px-3 py-1.5 text-sm hover:border-accent hover:text-accent"
            >
              Load Mia test pack
            </button>
            <button
              type="button"
              onClick={() => {
                closeDialog();
                void seedSampleLessons(true);
              }}
              className="mt-2 ml-2 border border-line bg-raised px-3 py-1.5 text-sm hover:border-accent hover:text-accent"
            >
              Add the sample Maths and English lessons again
            </button>
          </div>
        )}

        <div className="mt-6 flex items-center gap-2">
          {hasApiKey && (
            <>
              <button type="button" onClick={() => void clearKey()} className="mr-auto text-sm text-danger hover:underline">
                Remove saved key
              </button>
              <button type="button" onClick={closeDialog} className="btn-ghost">
                Cancel
              </button>
            </>
          )}
          <button type="submit" disabled={!key.trim() || saving} className="btn-primary ml-auto">
            {saving ? "Checking key…" : "Save key"}
          </button>
        </div>
      </form>
      {confirmDelete && (
        <ConfirmDialog
          title="Delete all uploaded files?"
          body={`All ${fileCount} saved files are removed from this computer, in every student's workspace. Your lesson logs, plans and worksheets are kept.`}
          confirmLabel="Delete files"
          onConfirm={() => {
            setConfirmDelete(false);
            void useDocuments.getState().deleteAll();
          }}
          onCancel={() => setConfirmDelete(false)}
        />
      )}
    </Modal>
  );
}
