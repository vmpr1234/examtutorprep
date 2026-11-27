// Sample data for trying Tutor Prep: the fake student "Mia Hartley" from testdata/tutor-prep.
// The lesson log mirrors 06_tutor_session_log.md, so what the app shows can be checked against that file.

import { isoDate, type CalendarLesson, type LogEntry } from "./tutor";

export const TEST_STUDENT = "Mia Hartley (test)";

export const TEST_LOG: Omit<LogEntry, "id">[] = [
  {
    date: "2026-09-08",
    topics: "Integers, fractions to percentages",
    wentWell: "Fast on mental percentages. Liked the number-line picture.",
    needsWork: "Forgets to flip signs when subtracting a negative.",
    homework: "10 questions on integers.",
    nextSteps: "Ratios and rates.",
  },
  {
    date: "2026-09-15",
    topics: "Ratios and rates; like terms",
    wentWell: "Sharing in a ratio clicked straight away.",
    needsWork: "Expanding brackets. Dropped the second term in 3(x + 4).",
    homework: "Ratio word problems and expanding brackets worksheet.",
    nextSteps: "One- and two-step equations.",
  },
  {
    date: "2026-09-22",
    topics: "One- and two-step equations",
    wentWell: "Explains inverse operations out loud, very clearly.",
    needsWork: "Checking answers. Did not substitute back.",
    homework: "Equations worksheet A.",
    nextSteps: "Equations with brackets.",
  },
  {
    date: "2026-09-29",
    topics: "Equations with brackets; unknowns on both sides",
    wentWell: "Unknowns on both sides once the 'keep the balance' idea was drawn on the whiteboard.",
    needsWork: "Negatives in brackets (Homework 6, 4/8).",
    homework: "Homework 6 (brackets) and one Science conclusion rewrite.",
    nextSteps: "Review Homework 6 corrections.",
  },
  {
    date: "2026-10-27",
    topics: "Probability (Term 4 Week 2); Homework 6 corrections",
    wentWell: "Spotted the difference between experimental and theoretical probability herself with the dice.",
    needsWork: "Science Prac 3 conclusions with reasons. Used 'because it fizzes' as the reason.",
    homework: "Finish Prac 3 write-up. Six probability questions.",
    nextSteps: "Revise brackets and probability.",
  },
  {
    date: "2026-11-17",
    topics: "Revision of brackets and probability; persuasive essay draft 2",
    wentWell: "Stayed focused for 45 minutes with a movement break at halfway.",
    needsWork: "Essay body paragraphs need evidence. Asked where the melatonin fact came from.",
    homework: "Probability homework check.",
    nextSteps: "Introduce linear graphs (y = mx + c). Review Prac 3 feedback.",
  },
];

/** Past sessions from the log, plus the next four Tuesdays after `today`. */
export function testLessons(today: Date): Omit<CalendarLesson, "id">[] {
  const past = TEST_LOG.map((e) => ({ date: e.date, time: "16:00", minutes: 60, topic: e.topics }));
  const firstTuesday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  do firstTuesday.setDate(firstTuesday.getDate() + 1);
  while (firstTuesday.getDay() !== 2);
  const topics = ["Linear graphs: y = mx + c", "Linear graphs and Prac 3 feedback", "Essay draft 3: evidence and linking words", "Term 4 revision"];
  const next = topics.map((topic, i) => {
    const d = new Date(firstTuesday.getFullYear(), firstTuesday.getMonth(), firstTuesday.getDate() + i * 7);
    return { date: isoDate(d), time: "16:00", minutes: 60, topic };
  });
  return [...past, ...next];
}
