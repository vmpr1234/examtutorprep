import { create } from "zustand";
import type { ChatMessage } from "../lib/chat";
import type { AnswerAttachment } from "../lib/ipc";
import type { ExamQuestion, ExamSummary, MarkResult } from "../lib/types";

/**
 * Each workspace's conversation, in order: chat messages and, in Exam Prep,
 * everything Marking Mode adds. Marking entries are snapshots, so they stay
 * readable after the session ends.
 */
export type Body =
  | ({ kind: "chat" } & ChatMessage)
  | { kind: "notice"; text: string }
  | { kind: "questionList"; questions: ExamQuestion[]; paperNames: Record<string, string> }
  | { kind: "question"; question: ExamQuestion; paperName?: string; attempt: number }
  | { kind: "answer"; text: string; images: AnswerAttachment[] }
  | { kind: "hint"; text: string }
  | { kind: "mark"; question: ExamQuestion; result: MarkResult }
  | { kind: "results"; title: string; summary: ExamSummary; questions: ExamQuestion[]; results: Record<string, MarkResult> };

export type Entry = Body & { id: string };
export type ChatEntry = Extract<Entry, { kind: "chat" }>;

interface FeedState {
  /** Keyed by workspace (see lib/workspace.ts). */
  feeds: Record<string, Entry[]>;
  /** Adds an entry to a workspace's conversation and returns its id. */
  push(key: string, body: Body, id?: string): string;
  clear(key: string): void;
  update(id: string, change: (entry: Entry) => Entry): void;
  remove(id: string): void;
}

export const useFeed = create<FeedState>((set, get) => {
  const eachFeed = (change: (feed: Entry[]) => Entry[]) => {
    set({ feeds: Object.fromEntries(Object.entries(get().feeds).map(([key, feed]) => [key, change(feed)])) });
  };

  return {
    feeds: { exam: [], lesson: [] },
    push(key, body, id = crypto.randomUUID()) {
      const { feeds } = get();
      set({ feeds: { ...feeds, [key]: [...(feeds[key] ?? []), { ...body, id }] } });
      return id;
    },
    clear(key) {
      const { [key]: _gone, ...rest } = get().feeds;
      set({ feeds: rest });
    },
    update: (id, change) => eachFeed((feed) => feed.map((e) => (e.id === id ? change(e) : e))),
    remove: (id) => eachFeed((feed) => feed.filter((e) => e.id !== id)),
  };
});
