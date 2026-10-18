import Anthropic from "@anthropic-ai/sdk";
import { loadApiKey } from "../keyStore";
import { MAX_RETRIES } from "./config";
import { MissingApiKeyError } from "./errors";

let client: { key: string; instance: Anthropic } | undefined;

export function clientForKey(apiKey: string): Anthropic {
  return new Anthropic({ apiKey, maxRetries: MAX_RETRIES });
}

/** Returns a client for the stored key, rebuilding it if the key changed. */
export async function getClient(): Promise<Anthropic> {
  const key = await loadApiKey();
  if (!key) throw new MissingApiKeyError();
  if (client?.key !== key) client = { key, instance: clientForKey(key) };
  return client.instance;
}
