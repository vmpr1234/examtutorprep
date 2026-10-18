import { useState, type FormEvent } from "react";
import { findQuestionIndex } from "../lib/marking";
import { currentQuestion } from "../lib/markingSession";
import { useMarking } from "../store/marking";
import { AnswerBox } from "./AnswerBox";
import { Spinner } from "./Spinner";

/** The controls for whatever the session is waiting on, shown at the end of the conversation. */
export function MarkingLivePanel() {
  const { session, next, tryAgain, goBackToEarlier, finishExam } = useMarking();
  if (!session) return null;

  switch (session.phase) {
    case "preparing":
      return (
        <Spinner
          label={`Reading ${session.exams.map((d) => d.name).join(", ")} and preparing the questions… This can take a minute.`}
        />
      );
    case "choosingStart":
      return <StartChooser />;
    case "answering":
      return <AnswerBox />;
    case "marking":
      return <Spinner label="Marking your answer…" />;
    case "marked": {
      const isLast = session.position + 1 >= session.queue.length;
      return (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={next}
            autoFocus
            className="rounded-xl bg-accent px-5 py-2 text-sm font-medium text-accent-contrast hover:opacity-90"
          >
            {isLast ? "Continue" : "Next question"}
          </button>
          <button
            type="button"
            onClick={tryAgain}
            className="rounded-xl border border-line px-4 py-2 text-sm hover:border-accent hover:text-accent"
          >
            Try again
          </button>
        </div>
      );
    }
    case "endOfPaper": {
      const first = session.questions[0];
      const before = session.questions[session.startIndex - 1];
      const start = session.questions[session.startIndex];
      return (
        <div className="rounded-2xl border border-line bg-raised px-5 py-4">
          <p className="text-sm">
            That's the last question. You started at Q{start.id}: would you like to go back and do Q{first.id}
            {before.uid !== first.uid ? `–Q${before.id}` : ""}, or finish now?
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={goBackToEarlier}
              className="rounded-xl bg-accent px-4 py-2 text-sm font-medium text-accent-contrast hover:opacity-90"
            >
              Do the earlier questions
            </button>
            <button
              type="button"
              onClick={() => void finishExam()}
              className="rounded-xl border border-line px-4 py-2 text-sm hover:border-accent hover:text-accent"
            >
              Finish now
            </button>
          </div>
        </div>
      );
    }
    case "summarising":
      return <Spinner label="Adding up your results…" />;
    case "done":
      return null;
  }
}

function StartChooser() {
  const { session, chooseStart } = useMarking();
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string>();
  if (!session) return null;
  const { questions } = session;

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const index = findQuestionIndex(questions, typed);
    if (index < 0) setError(`There's no question "${typed.trim()}". Pick one from the list.`);
    else chooseStart(index);
  }

  return (
    <div className="rounded-2xl border border-line bg-raised px-5 py-4">
      <p className="text-[15px] font-medium">Which question would you like to start with?</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => chooseStart(0)}
          autoFocus
          className="rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-accent-contrast hover:opacity-90"
        >
          Start from Q{questions[0].id}
        </button>
        {questions.slice(1).map((q, i) => (
          <button
            key={q.uid}
            type="button"
            onClick={() => chooseStart(i + 1)}
            className="rounded-full border border-line px-3 py-1.5 text-sm hover:border-accent hover:text-accent"
          >
            Q{q.id}
          </button>
        ))}
      </div>
      <form onSubmit={onSubmit} className="mt-3 flex items-center gap-2">
        <input
          value={typed}
          onChange={(e) => {
            setTyped(e.target.value);
            setError(undefined);
          }}
          placeholder="Or type a question number, e.g. 3b"
          aria-label="Question number"
          className="w-64 rounded-lg border border-line bg-surface px-3 py-1.5 text-sm outline-none focus:border-accent"
        />
        <button type="submit" disabled={!typed.trim()} className="rounded-lg px-3 py-1.5 text-sm hover:bg-panel disabled:opacity-40">
          Go
        </button>
      </form>
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
    </div>
  );
}

/** "Q3b · 4 of 12 done" for the Marking Mode bar. */
export function useMarkingProgress(): string | undefined {
  const session = useMarking((s) => s.session);
  if (!session || session.questions.length === 0) return undefined;
  const done = Object.keys(session.results).length;
  const q = ["answering", "marking", "marked"].includes(session.phase) ? currentQuestion(session) : undefined;
  return `${q ? `Q${q.id} · ` : ""}${done} of ${session.questions.length} done`;
}
