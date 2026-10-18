import { useState, type FormEvent } from "react";
import { useSettings } from "../store/settings";

export function SettingsDialog() {
  const { hasApiKey, saveKey, clearKey, closeDialog } = useSettings();
  const [key, setKey] = useState("");
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(undefined);
    const message = await saveKey(key);
    setSaving(false);
    if (message) setError(message);
    else setKey("");
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-6">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
      >
        <h2 id="settings-title" className="text-lg font-semibold">
          {hasApiKey ? "Settings" : "Welcome to Exam Prep Assistant"}
        </h2>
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

        <div className="mt-6 flex items-center gap-2">
          {hasApiKey && (
            <button
              type="button"
              onClick={() => void clearKey()}
              className="mr-auto text-sm text-danger hover:underline"
            >
              Remove saved key
            </button>
          )}
          {hasApiKey && (
            <button
              type="button"
              onClick={closeDialog}
              className="rounded-xl px-4 py-2 text-sm hover:bg-panel"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={!key.trim() || saving}
            className="ml-auto rounded-xl bg-accent px-4 py-2 text-sm font-medium text-accent-contrast hover:opacity-90 disabled:opacity-40"
          >
            {saving ? "Checking key…" : "Save key"}
          </button>
        </div>
      </form>
    </div>
  );
}
