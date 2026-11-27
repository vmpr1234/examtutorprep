import { describe, expect, it } from "vitest";
import {
  clampMarks,
  cleanMaterial,
  endTime,
  isoDate,
  lessonsByDay,
  logForAi,
  markedToMarkdown,
  markedTotals,
  materialMarks,
  materialToMarkdown,
  monthGrid,
  normaliseMarked,
  parseIso,
  sortLog,
  upcoming,
  verdictOf,
  type CalendarLesson,
  type LogEntry,
} from "../src/lib/tutor";
import { TEST_LOG, testLessons } from "../src/lib/testPack";
import { isVisible, workspaceKey } from "../src/lib/workspace";

const entry = (date: string, topics = "t"): LogEntry => ({ id: date + topics, date, topics, wentWell: "", needsWork: "", homework: "", nextSteps: "" });
const lesson = (id: string, date: string, time: string, studentId?: string): CalendarLesson => ({ id, date, time, minutes: 60, topic: id, studentId });

describe("lesson log", () => {
  it("lists the newest lesson first and keeps the later entry first on the same day", () => {
    const sorted = sortLog([entry("2026-09-08", "a"), entry("2026-11-17", "b"), entry("2026-09-08", "c")]);
    expect(sorted.map((e) => e.topics)).toEqual(["b", "c", "a"]);
  });

  it("gives the AI only the most recent lessons", () => {
    const text = logForAi(TEST_LOG.map((e, i) => ({ ...e, id: String(i) })), 2);
    expect(text).toContain("2026-11-17");
    expect(text).toContain("2026-10-27");
    expect(text).not.toContain("2026-09-08");
  });
});

describe("calendar", () => {
  it("builds Monday-first weeks that cover the month", () => {
    const weeks = monthGrid(2026, 10); // November 2026 starts on a Sunday
    expect(weeks[0][0].iso).toBe("2026-10-26"); // the Monday before
    expect(weeks[0][6].iso).toBe("2026-11-01");
    const inMonth = weeks.flat().filter((c) => c.inMonth);
    expect(inMonth).toHaveLength(30);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
  });

  it("handles a month that starts on Monday without a leading week", () => {
    const weeks = monthGrid(2026, 5); // June 2026 starts on a Monday
    expect(weeks[0][0]).toMatchObject({ iso: "2026-06-01", inMonth: true });
  });

  it("round-trips dates without slipping a day", () => {
    expect(isoDate(parseIso("2026-11-27"))).toBe("2026-11-27");
    expect(parseIso("2026-03-01").getDate()).toBe(1);
  });

  it("groups lessons by day in time order", () => {
    const byDay = lessonsByDay([lesson("late", "2026-12-01", "17:00"), lesson("early", "2026-12-01", "09:30"), lesson("other", "2026-12-02", "10:00")]);
    expect(byDay.get("2026-12-01")?.map((l) => l.id)).toEqual(["early", "late"]);
    expect(byDay.get("2026-12-02")).toHaveLength(1);
  });

  it("works out the end time, wrapping past midnight", () => {
    expect(endTime("16:00", 60)).toBe("17:00");
    expect(endTime("16:30", 45)).toBe("17:15");
    expect(endTime("23:30", 60)).toBe("00:30");
  });

  it("lists upcoming lessons from today, soonest first, and skips the past", () => {
    const list = upcoming([lesson("past", "2026-11-01", "10:00"), lesson("b", "2026-12-08", "16:00"), lesson("a", "2026-12-01", "16:00")], "2026-11-27");
    expect(list.map((l) => l.id)).toEqual(["a", "b"]);
  });
});

describe("sample student pack", () => {
  it("puts the sample lessons on Tuesdays, the last four in the future", () => {
    const today = new Date(2026, 10, 27); // a Friday
    const lessons = testLessons(today);
    expect(lessons.filter((l) => l.date > "2026-11-27")).toHaveLength(4);
    for (const l of lessons) expect(parseIso(l.date).getDay()).toBe(2);
    expect(lessons.at(-4)?.date).toBe("2026-12-01");
  });
});

describe("materials", () => {
  const raw = {
    title: "  Brackets  ",
    instructions: " Show every step. ",
    questions: [
      { text: "Solve 2(x + 4) = 18", marks: 2, answer: "x = 5", working: "2x + 8 = 18" },
      { text: "   ", marks: 3, answer: "", working: "" },
      { text: "Solve -4(x - 3) = 8", marks: 99, answer: "x = 1", working: "" },
      { text: "Solve x + 1 = 2", marks: 0, answer: "1", working: "" },
    ],
  };

  it("drops blank questions and keeps marks between 1 and 20", () => {
    const m = cleanMaterial(raw);
    expect(m.title).toBe("Brackets");
    expect(m.questions.map((q) => q.marks)).toEqual([2, 20, 1]);
    expect(materialMarks(m)).toBe(23);
  });

  it("leaves answers out of the student copy", () => {
    const m = cleanMaterial(raw);
    const student = materialToMarkdown(m, false);
    const tutor = materialToMarkdown(m, true, "Support");
    expect(student).toContain("Solve 2(x + 4) = 18");
    expect(student).not.toContain("x = 5");
    expect(tutor).toContain("## Answers");
    expect(tutor).toContain("x = 5");
    expect(tutor.startsWith("# Brackets (Support)")).toBe(true);
  });
});

describe("marking a student's work", () => {
  const output = {
    overview: " Four of eight. ",
    strengths: "Inverse operations.",
    nextSteps: "Expand brackets first.",
    items: [
      { label: "Q1", studentAnswer: "x = 5", marksAwarded: 1, marksAvailable: 1, feedback: "Good." },
      { label: "Q2", studentAnswer: "x = 7", marksAwarded: 0, marksAvailable: 1, feedback: "Distribute the 2." },
      { label: "Q3", studentAnswer: "x = 4", marksAwarded: 5, marksAvailable: 2, feedback: "Over the limit." },
      { label: "Q4", studentAnswer: "x = 1", marksAwarded: 1.3, marksAvailable: 3, feedback: "Half marks only." },
    ],
  };
  let n = 0;
  const work = normaliseMarked(output, { docName: "hw6.pdf", subject: " Maths " }, () => `id${n++}`);

  it("never awards more than is available and rounds to half marks", () => {
    expect(work.items.map((i) => i.marksAwarded)).toEqual([1, 0, 2, 1.5]);
    expect(clampMarks(-3, 2)).toBe(0);
    expect(clampMarks(NaN, 2)).toBe(0);
  });

  it("totals the marks itself rather than trusting the model", () => {
    expect(markedTotals(work.items)).toEqual({ awarded: 4.5, available: 7, percentage: 64 });
    expect(markedTotals([])).toEqual({ awarded: 0, available: 0, percentage: 0 });
  });

  it("sets the verdict from the marks", () => {
    expect(work.items.map(verdictOf)).toEqual(["correct", "incorrect", "correct", "partial"]);
  });

  it("writes feedback the tutor can pass on", () => {
    const md = markedToMarkdown(work, "Mia");
    expect(md).toContain("Score: 4.5 / 7 (64%)");
    expect(md).toContain("### Q2: 0 / 1");
    expect(md).toContain("Distribute the 2.");
    expect(md).toContain("Subject: Maths");
  });
});

describe("keeping students apart", () => {
  const files = {
    exam: { sections: ["exam" as const] },
    general: { sections: ["lesson" as const] },
    mia: { sections: ["lesson" as const], studentId: "mia" },
    leo: { sections: ["lesson" as const], studentId: "leo" },
    shared: { sections: ["exam" as const, "lesson" as const], studentId: "mia" },
  };
  const seenBy = (section: "exam" | "lesson", studentId?: string) =>
    Object.entries(files)
      .filter(([, f]) => isVisible(f, section, studentId))
      .map(([name]) => name);

  it("shows a student's files only in that student's workspace", () => {
    expect(seenBy("lesson", "mia")).toEqual(["mia", "shared"]);
    expect(seenBy("lesson", "leo")).toEqual(["leo"]);
    expect(seenBy("lesson")).toEqual(["general"]);
  });

  it("keeps Exam Prep to the files marked for it", () => {
    expect(seenBy("exam")).toEqual(["exam", "shared"]);
  });

  it("gives each student their own workspace key", () => {
    const keys = [workspaceKey("exam"), workspaceKey("lesson"), workspaceKey("lesson", "mia"), workspaceKey("lesson", "leo")];
    expect(new Set(keys).size).toBe(4);
    expect(workspaceKey("exam", "mia")).toBe("exam");
  });
});
