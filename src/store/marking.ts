import { create } from "zustand";
import { resultsToMarkdown } from "../lib/exportResults";
import type { AnswerAttachment } from "../lib/ipc";
import { computeScore, skippedResult, toMarkResult, toSummary } from "../lib/marking";
import * as S from "../lib/markingSession";
import type { ExamQuestion } from "../lib/types";
import { useDocuments } from "./documents";
import { useFeed, type Body } from "./feed";
import { useToasts } from "./toasts";

interface MarkingState {
  pickerOpen: boolean;
  /** Present while Marking Mode is on. */
  session?: S.Session;
  draft: { text: string; attachments: AnswerAttachment[] };
  hintLoading: boolean;

  /** The Marking Mode button: starts a session, or opens the picker for several documents. */
  enter(): void;
  closePicker(): void;
  begin(selection: S.Selection): Promise<void>;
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
  finishExam(): void;
  retryIncorrect(): void;
  exportResults(): Promise<void>;
  exit(): void;
  /** The id of the question being answered right now, for side questions in chat. */
  openQuestionId(): string | undefined;
}

const emptyDraft = () => ({ text: "", attachments: [] as AnswerAttachment[] });

export const useMarking = create<MarkingState>((set, get) => {
  const toast = (message: string) => useToasts.getState().push(message);
  /** Marking Mode lives in Exam Prep, whichever tab is showing. */
  const push = (body: Body) => useFeed.getState().push("exam", body);

  /** True if the session the caller started with is still the current one. */
  const stillCurrent = (id: string) => get().session?.id === id;

  function clearDraft() {
    window.api.marking.releaseAnswerImages(get().draft.attachments.map((a) => a.id));
    set({ draft: emptyDraft() });
  }

  /** Applies a transition, then does whatever the new phase needs. */
  function transition(session: S.Session) {
    set({ session });
    if (session.phase === "answering") {
      const question = S.currentQuestion(session)!;
      push({
        kind: "question",
        question,
        paperName: session.exams.length > 1 ? session.exams.find((d) => d.id === question.sourceDocId)?.name : undefined,
        attempt: (session.results[question.uid]?.attempts ?? 0) + 1,
      });
    } else if (session.phase === "summarising") {
      void summarise(session);
    }
  }

  async function summarise(session: S.Session) {
    const { questions, results } = session;
    // Notes chosen in the picker, else any uploaded notes.
    const notes = session.notes.length ? session.notes : useDocuments.getState().docs.filter((d) => d.sections.includes("exam") && d.role === "notes");
    const outcome = await window.api.marking.summarise({ questions, results, notesDocIds: notes.map((d) => d.id) });
    if (!stillCurrent(session.id)) return;

    let summary;
    if (outcome.ok) {
      summary = outcome.value;
    } else {
      // The score never depends on the AI, so show it even if the write-up failed.
      toast(`The written summary couldn't be generated: ${outcome.error}`);
      summary = toSummary(
        computeScore(questions, results),
        "Your marks are below. The written summary couldn't be generated this time.",
      );
    }
    push({ kind: "results", title: session.exams.map((d) => d.name).join(", "), summary, questions, results });
    set({ session: { ...session, phase: "done" } });
  }

  const contextDocIds = (session: S.Session, question: ExamQuestion) => [
    question.sourceDocId,
    ...session.guides.map((d) => d.id),
  ];

  return {
    pickerOpen: false,
    draft: emptyDraft(),
    hintLoading: false,

    enter() {
      const docs = useDocuments.getState().docs.filter((d) => d.sections.includes("exam"));
      if (docs.length === 1) void get().begin({ exams: docs, guides: [], notes: [] });
      else if (docs.length > 1) set({ pickerOpen: true });
    },

    closePicker: () => set({ pickerOpen: false }),

    async begin(selection) {
      const session = S.createSession(crypto.randomUUID(), selection);
      set({ pickerOpen: false, session, draft: emptyDraft() });

      const outcome = await window.api.marking.extract(
        selection.exams.map((d) => d.id),
        selection.guides.map((d) => d.id),
      );
      if (!stillCurrent(session.id)) return;
      if (!outcome.ok) {
        toast(outcome.error);
        push({ kind: "notice", text: `Couldn't start Marking Mode: ${outcome.error}` });
        set({ session: undefined });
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
      set({ session: { ...session, questions: outcome.value, phase: "choosingStart" } });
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
      if (session?.phase !== "answering" || (!draft.text.trim() && draft.attachments.length === 0)) return;
      const question = S.currentQuestion(session)!;

      const answerId = push({ kind: "answer", text: draft.text, images: draft.attachments });
      set({ session: { ...session, phase: "marking" } });

      const outcome = await window.api.marking.mark({
        question,
        answer: draft.text,
        attachmentIds: draft.attachments.map((a) => a.id),
        contextDocIds: contextDocIds(session, question),
      });
      if (!stillCurrent(session.id)) return;

      if (!outcome.ok) {
        // Put the answer back in the box so nothing is lost.
        toast(outcome.error);
        useFeed.getState().remove(answerId);
        set({ session });
        return;
      }

      const result = toMarkResult(
        question,
        outcome.value,
        session.results[question.uid],
        S.hintUsed(session, question.uid),
      );
      push({ kind: "mark", question, result });
      clearDraft();
      set({ session: S.recordMark(session, result) });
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
      set({ session: S.recordHint(now, question.uid, outcome.value) });
    },

    skip() {
      const { session } = get();
      if (session?.phase !== "answering") return;
      const question = S.currentQuestion(session)!;
      clearDraft();
      push({ kind: "notice", text: `Skipped Q${question.id}` });
      transition(S.skip(session, skippedResult(question, S.hintUsed(session, question.uid))));
    },

    next() {
      const { session } = get();
      if (session?.phase === "marked") transition(S.advance(session));
    },

    tryAgain() {
      const { session } = get();
      if (session?.phase === "marked") transition({ ...session, phase: "answering" });
    },

    goBackToEarlier() {
      const { session } = get();
      if (session?.phase === "endOfPaper") transition(S.goBackToEarlier(session));
    },

    finishExam() {
      const { session } = get();
      if (!session || !S.canFinish(session)) return;
      clearDraft();
      transition({ ...session, phase: "summarising" });
    },

    retryIncorrect() {
      const { session } = get();
      if (session?.phase !== "done") return;
      const retry = S.retryIncorrect(session);
      push({
        kind: "notice",
        text: `Retrying ${retry.queue.length} question${retry.queue.length > 1 ? "s" : ""} you didn't get full marks on.`,
      });
      transition(retry);
    },

    async exportResults() {
      const entry = useFeed.getState().feeds.exam.findLast((e) => e.kind === "results");
      if (entry?.kind !== "results") return;
      const markdown = resultsToMarkdown(entry.title, entry.summary, entry.questions, entry.results);
      const name = `Results - ${entry.title.replace(/\.[^.]+$/, "")}.md`;
      const outcome = await window.api.files.saveMarkdown(name, markdown);
      if (!outcome.ok) toast(outcome.error);
      else if (outcome.value) useToasts.getState().push("Results exported.", "info");
    },

    exit() {
      const { session } = get();
      clearDraft();
      if (session && session.phase !== "done") push({ kind: "notice", text: "Marking Mode ended." });
      set({ pickerOpen: false, session: undefined, hintLoading: false });
    },

    openQuestionId() {
      const { session } = get();
      return session && S.questionOpen(session) ? S.currentQuestion(session)?.id : undefined;
    },
  };
});
