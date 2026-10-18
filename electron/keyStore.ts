import { app, safeStorage } from "electron";
import { readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

// The API key is encrypted with the OS keychain/DPAPI via safeStorage and
// written to the user-data folder. If OS encryption is unavailable the key
// is held in memory only and must be re-entered next launch.

const keyPath = () => join(app.getPath("userData"), "api-key.bin");

let cached: string | undefined;

export async function loadApiKey(): Promise<string | undefined> {
  if (cached) return cached;
  if (!safeStorage.isEncryptionAvailable()) return undefined;
  try {
    cached = safeStorage.decryptString(await readFile(keyPath()));
  } catch {
    cached = undefined;
  }
  return cached;
}

export async function saveApiKey(key: string): Promise<void> {
  cached = key;
  if (safeStorage.isEncryptionAvailable()) {
    await writeFile(keyPath(), safeStorage.encryptString(key), { mode: 0o600 });
  }
}

export async function clearApiKey(): Promise<void> {
  cached = undefined;
  await rm(keyPath(), { force: true });
}
