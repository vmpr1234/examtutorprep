import { create } from "zustand";
import { resultsToMarkdown } from "../lib/exportResults";
import type { AnswerAttachment } from "../lib/ipc";
import { computeScore, skippedResult, toMarkResult } from "../lib/marking";
import * as S from "../lib/markingSession";
import { nextSeq } from "../lib/seq";
import type { ExamQuestion, ExamSummary, MarkResult, UploadedDoc } from "../lib/types";
import { useDocuments } from "./documents";
import { useToasts } from "./toasts";

/**
 * Everything Marking Mode adds to the conversation. Entries are snapshots, so
 * they stay readable in the history after the session ends.
 */
export type FeedEntry = { seq: number } & (
  | { kind: "notice"; text: string }
  | { kind: "questionList"; questions: ExamQuestion[]; paperNames: Record<string, string> }
  | { kind: "question"; question: ExamQuestion; paperName?: string; attempt: number }
  | { kind: "answer"; text: string; images: AnswerAttachment[] }
  | { kind: "hint"; text: string }
  | { kind: "mark"; question: ExamQuestion; result: MarkResult }
  | { kind: "skipped"; question: ExamQuestion }
  | {
      kind: "results";
      sessionId: string;
      title: string;
      summary: ExamSummary;
      questions: ExamQuestion[];
      results: Record<string, MarkResult>;
    }
);

type NewEntry = FeedEntry extends infer E ? (E extends FeedEntry ? Omit<E, "seq"> : never) : never;

export interface Selection {
  exams: UploadedDoc[];
  guides: UploadedDoc[];
  notes: UploadedDoc[];
}

interface MarkingState {
  active: boolean;
  pickerOpen: boolean;
  session?: S.Session;
  feed: FeedEntry[];
  draft: { text: string; attachments: AnswerAttachment[] };
  hintLoading: boolean;

  /** The Marking Mode button: starts a session, or opens the picker for several documents. */
  enter(): void;
  closePicker(): void;
  begin(selection: Selection): Promise<void>;
  chooseStart(index: number): void;
  setDraftText(text: string): void;
  attachImages(): Promise<void>;
  removeAttachment(id: string): void;
  submit(): Promise<void>;
  hint(): Promise<void>;
  skip(): void;
  next(): void;
  tryAgain(): void;
  goBackToEarlier(): void;
  finishExam(): Promise<void>;
  retryIncorrect(): void;
  exportResults(entry: Extract<FeedEntry, { kind: "results" }>): Promise<void>;
  exit(): void;
  /** The id of the question being answered right now, for side questions in chat. */
  openQuestionId(): string | undefined;
}

const emptyDraft = () => ({ text: "", attachments: [] as AnswerAttachment[] });

export const useMarking = create<MarkingState>((set, get) => {
  const toast = (message: string) => useToasts.getState().push(message);

  function push(entry: NewEntry) {
    set({ feed: [...get().feed, { ...entry, seq: nextSeq() } as FeedEntry] });
  }

  /** Applies a transition, then does whatever the new phase needs. */
  function transition(session: S.Session) {
    set({ session });
    if (session.phase === "answering") {
      const question = S.currentQuestion(session)!;
      const paperName = session.exams.length > 1 ? session.exams.find((d) => d.id === question.sourceDocId)?.name : undefined;
      push({ kind: "question", question, paperName, attempt: (session.results[question.uid]?.attempts ?? 0) + 1 });
    } else if (session.phase === "summarising") {
      void summarise();
    }
  }

  /** True if the session the caller started with is still the current one. */
  const stillCurrent = (id: string) => get().session?.id === id;

  function contextDocIds(session: S.Session, question: ExamQuestion): string[] {
    return [question.sourceDocId, ...session.guides.map((d) => d.id)];
  }

  async function summarise() {
    const session = get().session!;
    const { questions, results } = session;
    const outcome = await window.api.marking.summarise({
      questions,
      results,
      notesDocIds: notesFor(session).map((d) => d.id),
    });
    if (!stillCurrent(session.id)) return;

    let summary: ExamSummary;
    if (outcome.ok) {
      summary = outcome.value;
    } else {
      // The score never depends on the AI, so show it even if the write-up failed.
      toast(`The written summary couldn't be generated: ${outcome.error}`);
      const score = computeScore(questions, results);
      summary = {
        totalMarks: score.totalMarks,
        marksAwarded: score.marksAwarded,
        percentage: score.percentage,
        overview: "Your marks are below. The written summary couldn't be generated this time.",
        topicsToRevise: score.weakTopics.map((t) => ({
          topic: t.topic,
          marksLost: t.marksLost,
          suggestion: `Review ${t.topic} and practise similar questions.`,
        })),
      };
    }
    push({
      kind: "results",
      sessionId: session.id,
      title: session.exams.map((d) => d.name).join(", "),
      summary,
      questions,
      results,
    });
    set({ session: S.done(session) });
  }

  return {
    active: false,
    pickerOpen: false,
    feed: [],
    draft: emptyDraft(),
    hintLoading: false,

    enter() {
      const { docs } = useDocuments.getState();
      if (docs.length === 1) {
        void get().begin({ exams: docs, guides: [], notes: [] });
      } else if (docs.length > 1) {
        set({ pickerOpen: true });
      }
    },

    closePicker: () => set({ pickerOpen: false }),

    async begin(selection) {
      const session = S.createSession(crypto.randomUUID(), selection);
      set({ active: true, pickerOpen: false, session, draft: emptyDraft() });

      const outcome = await window.api.marking.extract(
        selection.exams.map((d) => d.id),
        selection.guides.map((d) => d.id),
      );
      if (!stillCurrent(session.id)) return;
      if (!outcome.ok) {
        toast(outcome.error);
        push({ kind: "notice", text: `Couldn't start Marking Mode: ${outcome.error}` });
        set({ active: false, session: undefined });
        return;
      }

      if (selection.guides.length === 0) {
        push({ kind: "notice", text: "No marking guide provided — I'll mark against my own worked solutions." });
      }
      push({
        kind: "questionList",
        questions: outcome.value,
        paperNames: Object.fromEntries(selection.exams.map((d) => [d.id, d.name])),
      });
      set({ session: S.withQuestions(session, outcome.value) });
    },

    chooseStart(index) {
      const { session } = get();
      if (session?.phase === "choosingStart") transition(S.startAt(session, index));
    },

    setDraftText: (text) => set({ draft: { ...get().draft, text } }),

    async attachImages() {
      const outcome = await window.api.marking.pickAnswerImages();
      if (!outcome.ok) return toast(outcome.error);
      const { draft } = get();
      set({ draft: { ...draft, attachments: [...draft.attachments, ...outcome.value] } });
    },

    removeAttachment(id) {
      const { draft } = get();
      window.api.marking.releaseAnswerImages([id]);
      set({ draft: { ...draft, attachments: draft.attachments.filter((a) => a.id !== id) } });
    },

    async submit() {
      const { session, draft } = get();
      if (session?.phase !== "answering") return;
      if (!draft.text.trim() && draft.attachments.length === 0) return;
      const question = S.currentQuestion(session)!;

      push({ kind: "answer", text: draft.text, images: draft.attachments });
      const answerSeq = get().feed.at(-1)!.seq;
      set({ session: { ...session, phase: "marking" } });

      const outcome = await window.api.marking.mark({
        question,
        answer: draft.text,
        attachmentIds: draft.attachments.map((a) => a.id),
        contextDocIds: contextDocIds(session, question),
      });
      if (!stillCurrent(session.id) || get().session!.phase !== "marking") return;

      if (!outcome.ok) {
        // Put the answer back in the box so nothing is lost.
        toast(outcome.error);
        set({ feed: get().feed.filter((e) => e.seq !== answerSeq), session: { ...session, phase: "answering" } });
        return;
      }

      const current = get().session!;
      const result = toMarkResult(
        question,
        outcome.value,
        current.results[question.uid],
        S.hintUsed(current, question.uid),
      );
      window.api.marking.releaseAnswerImages(draft.attachments.map((a) => a.id));
      push({ kind: "mark", question, result });
      set({ session: S.recordMark(current, result), draft: emptyDraft() });
    },

    async hint() {
      const { session, draft, hintLoading } = get();
      if (session?.phase !== "answering" || hintLoading) return;
      const question = S.currentQuestion(session)!;
      set({ hintLoading: true });
      const outcome = await window.api.marking.hint({
        question,
        draft: draft.text,
        previousHints: session.hints[question.uid] ?? [],
        contextDocIds: contextDocIds(session, question),
      });
      set({ hintLoading: false });
      // Ignore a hint that arrives after the student has moved on.
      const now = get().session;
      if (now?.id !== session.id || now.phase !== "answering" || S.currentQuestion(now)?.uid !== question.uid) return;
      if (!outcome.ok) return toast(outcome.error);
      push({ kind: "hint", text: outcome.value });
      set({ session: S.recordHint(get().session!, question.uid, outcome.value) });
    },

    skip() {
      const { session, draft } = get();
      if (session?.phase !== "answering") return;
      const question = S.currentQuestion(session)!;
      window.api.marking.releaseAnswerImages(draft.attachments.map((a) => a.id));
      set({ draft: emptyDraft() });
      push({ kind: "skipped", question });
      transition(S.skip(session, skippedResult(question, S.hintUsed(session, question.uid))));
    },

    next() {
      const { session } = get();
      if (session?.phase === "marked") transition(S.advance(session));
    },

    tryAgain() {
      const { session } = get();
      if (session?.phase !== "marked") return;
      const question = S.currentQuestion(session)!;
      set({ session: S.tryAgain(session) });
      push({
        kind: "question",
        question,
        attempt: session.results[question.uid].attempts + 1,
        paperName: session.exams.length > 1 ? session.exams.find((d) => d.id === question.sourceDocId)?.name : undefined,
      });
    },

    goBackToEarlier() {
      const { session } = get();
      if (session?.phase === "endOfPaper") transition(S.goBackToEarlier(session));
    },

    async finishExam() {
      const { session, draft } = get();
      // Not while an answer is being marked: its result would land after the results.
      if (!session || ["preparing", "marking", "summarising", "done"].includes(session.phase)) return;
      window.api.marking.releaseAnswerImages(draft.attachments.map((a) => a.id));
      set({ draft: emptyDraft() });
      transition(S.finish(session));
    },

    retryIncorrect() {
      const { session } = get();
      if (session?.phase !== "done") return;
      const retry = S.retryIncorrect(session);
      if (retry.queue.length === 0) return;
      push({
        kind: "notice",
        text: `Retrying ${retry.queue.length} question${retry.queue.length > 1 ? "s" : ""} you didn't get full marks on.`,
      });
      transition(retry);
    },

    async exportResults(entry) {
      const markdown = resultsToMarkdown(entry.title, entry.summary, entry.questions, entry.results);
      const name = `Results - ${entry.title.replace(/\.[^.]+$/, "")}.md`;
      const outcome = await window.api.files.saveMarkdown(name, markdown);
      if (!outcome.ok) toast(outcome.error);
      else if (outcome.value) useToasts.getState().push("Results exported.", "info");
    },

    exit() {
      const { session, draft } = get();
      window.api.marking.releaseAnswerImages(draft.attachments.map((a) => a.id));
      if (session && session.phase !== "done") push({ kind: "notice", text: "Marking Mode ended." });
      set({ active: false, pickerOpen: false, session: undefined, draft: emptyDraft(), hintLoading: false });
    },

    openQuestionId() {
      const { session } = get();
      if (!session || !["answering", "marking", "marked"].includes(session.phase)) return undefined;
      return S.currentQuestion(session)?.id;
    },
  };
});

/** Notes for the revision suggestions: those chosen in the picker, else any uploaded notes. */
function notesFor(session: S.Session): UploadedDoc[] {
  if (session.notes.length) return session.notes;
  return useDocuments.getState().docs.filter((d) => d.role === "notes");
}
