// Two made-up lessons for the sample student, one Maths and one English, with everything that goes with them:
// log entries, calendar slots, plans, worksheets and marked work. Loaded once on startup (see store/seed.ts).
// All fake: written to match the files in testdata/tutor-prep, so what the app shows can be checked against them.

import type { Material, MarkWorkOutput } from "./schemas";
import { isoDate, type LogEntry } from "./tutor";

const shift = (from: Date, days: number) => isoDate(new Date(from.getFullYear(), from.getMonth(), from.getDate() + days));

/** The two lessons that just happened, and the two coming up. */
export function sampleDates(today: Date) {
  return {
    mathsDone: shift(today, -3),
    englishDone: shift(today, -2),
    mathsNext: shift(today, 4),
    englishNext: shift(today, 5),
  };
}

/** Details for the sample files, so they show a summary without waiting for (or paying for) the AI. Keyed by file number. */
export const SAMPLE_FILES: Record<string, { summary: string; usage: string; folder: string }> = {
  "03": {
    summary:
      "Mia's Homework 6 on solving equations with brackets. Her answers are in blue and the tutor's corrections in red. She scored 4 out of 8, and every mistake involves brackets or negative numbers.",
    usage: "Use in Mark work, and to spot the mistakes that keep coming up when planning Maths lessons for Mia.",
    folder: "Maths",
  },
  "05": {
    summary:
      "Draft 2 of Mia's persuasive essay on starting the school day at 9:30am. It has a strong hook and thesis, and a teacher's comment asking for evidence, linking words and a clear rebuttal.",
    usage: "Use in Mark work for essay feedback, and when planning English lessons on evidence and structure.",
    folder: "English",
  },
  "08": {
    summary:
      "A lesson plan introducing linear graphs (y = mx + c): a starter, worked examples, practice and an exit check, with support and stretch tasks.",
    usage: "Use when planning the next Maths lesson for Mia, and as a model for the plan layout.",
    folder: "Maths",
  },
  "10": {
    summary: "A photo of Mia's handwritten working for Homework 6, with her answers to the eight equations.",
    usage: "Use to try Mark work on handwriting, together with the Homework 6 sheet as the task.",
    folder: "Maths",
  },
};

export const SAMPLE_FILE_NUMBERS = {
  maths: ["08", "03", "10"],
  english: ["05"],
};

type LogDraft = Omit<LogEntry, "id" | "fileIds">;

export const SAMPLE_LOG: { maths: LogDraft; english: LogDraft } = {
  maths: {
    date: "",
    topics: "Linear graphs: gradient and y-intercept (Maths)",
    wentWell: "Plotted y = 2x + 1 from a table of values without help, and described the gradient as 'steepness' in her own words.",
    needsWork: "Mixes up m and c. Dropped the negative sign on a negative gradient.",
    homework: "Plotting lines worksheet (6 questions).",
    nextSteps: "Check the homework, then graphs from equations without a table of values.",
  },
  english: {
    date: "",
    topics: "Persuasive essay draft 3: evidence and linking words (English)",
    wentWell: "Found a source for the melatonin claim and linked her paragraphs with 'Another reason' and 'This matters because'.",
    needsWork: "The counter-argument paragraph still has no rebuttal sentence. Spelling: 'definately'.",
    homework: "Redraft the counter-argument paragraph with a clear rebuttal.",
    nextSteps: "Read draft 3 aloud together and circle every linking word.",
  },
};

/** What the next Maths lesson looks like in Planning Mode: [content for each of the six default sections]. */
export const SAMPLE_PLAN = {
  topic: "Linear graphs: graphs from equations",
  objective: "Draw the graph of a line from its equation y = mx + c, and say what m and c mean.",
  successCriteria: "Plots three correct lines on her own, and names the gradient and y-intercept of each without mixing them up.",
  materials: "Graph paper, ruler, the Plotting lines worksheet (support and stretch copies).",
  phases: [
    "Ask about the homework. Check she knows which of her two Prac 3 conclusions to redo.",
    "Retrieval: three quick questions on gradient from last lesson. Include one negative gradient.",
    "One worked example: y = -2x + 3. Colour m and c in different colours so they stop swapping.",
    "Guided: plot y = x + 2. Independent: plot y = 3x - 1 and y = -x + 4, naming m and c each time. Stretch: find the equation from a graph.",
    "Three questions. Underline the key words first (she misses small words such as 'not').",
    "Recap with the colour code. Set the homework. 3 minute movement break before the exit check if focus drops.",
  ],
  homework: "Worksheet: 6 lines to plot, naming m and c each time (support copy for questions 1 to 3).",
  nextTime: "Needs work: swaps m and c, drops negative signs.\nPlan: graphs from equations, then finding an equation from a graph.",
};

export const SAMPLE_FORTNIGHT = {
  goals: "Maths: confident with y = mx + c and brackets with negatives (Term 4 assessment). English: draft 3 of the essay with evidence, linking words and a rebuttal.",
  topics: "Linear graphs, then equations from graphs, then a mixed revision of brackets and probability. English: evidence, linking words, rebuttal, proofreading.",
  checkpoint: "End of week 2: a 5 question quiz on linear graphs and brackets, and a read-through of the final essay.",
  watch: "Swapping m and c. Dropping negative signs. Focus after about 25 minutes on one topic.",
};

export const SAMPLE_MATERIALS: { maths: { standard: Material; support: Material; stretch: Material }; english: Material } = {
  maths: {
    standard: {
      title: "Equations with brackets and negatives",
      instructions: "Show every step. Expand the brackets on their own line first, then check your answer by substituting it back.",
      questions: [
        { text: "Solve 2(x + 4) = 18", marks: 2, answer: "x = 5", working: "2x + 8 = 18, 2x = 10, x = 5" },
        { text: "Solve 3(x - 2) = 12", marks: 2, answer: "x = 6", working: "3x - 6 = 12, 3x = 18, x = 6" },
        { text: "Solve -4(x - 3) = 8", marks: 3, answer: "x = 1", working: "-4x + 12 = 8, -4x = -4, x = 1" },
        { text: "Solve 5(2x + 1) = 35", marks: 3, answer: "x = 3", working: "10x + 5 = 35, 10x = 30, x = 3" },
        { text: "Solve 3(2x - 1) = 2(x + 9)", marks: 4, answer: "x = 5.25", working: "6x - 3 = 2x + 18, 4x = 21, x = 5.25" },
        { text: "Mia says -3(x - 2) = -3x - 6. Explain her mistake and give the correct expansion.", marks: 3, answer: "-3 x -2 = +6, so the correct expansion is -3x + 6.", working: "A negative times a negative is positive." },
      ],
    },
    support: {
      title: "Equations with brackets and negatives",
      instructions: "Take it one step at a time. The first line of each question is done for you.",
      questions: [
        { text: "Solve 2(x + 4) = 18.  Step 1: 2x + 8 = 18.  Now finish it.", marks: 1, answer: "x = 5", working: "2x = 10, x = 5" },
        { text: "Expand 3(x - 2).  Then solve 3(x - 2) = 12.", marks: 2, answer: "x = 6", working: "3x - 6 = 12, 3x = 18, x = 6" },
        { text: "Expand -4(x - 3). Hint: -4 x -3 = +12.  Then solve -4(x - 3) = 8.", marks: 3, answer: "x = 1", working: "-4x + 12 = 8, -4x = -4, x = 1" },
        { text: "Solve 5(2x + 1) = 35.  Step 1: expand. Step 2: take 5 from both sides.", marks: 2, answer: "x = 3", working: "10x + 5 = 35, 10x = 30, x = 3" },
      ],
    },
    stretch: {
      title: "Equations with brackets and negatives",
      instructions: "Show full working and check each answer by substitution.",
      questions: [
        { text: "Solve 3(2x - 1) = 2(x + 9)", marks: 3, answer: "x = 5.25", working: "6x - 3 = 2x + 18, 4x = 21" },
        { text: "Solve -2(3x - 4) = 5(1 - x) + 7", marks: 4, answer: "x = -4", working: "-6x + 8 = 5 - 5x + 7 = 12 - 5x, -x = 4, x = -4" },
        { text: "Solve (x + 3)/2 = 4(x - 1) - 5", marks: 4, answer: "x = 3", working: "x + 3 = 8x - 18, 21 = 7x, x = 3" },
        { text: "A rectangle has length (x + 4) and width 3. Its perimeter is 26. Form and solve an equation for x, then give the area.", marks: 4, answer: "x = 6, area = 30", working: "2(x + 4 + 3) = 26, x + 7 = 13, x = 6. Length 10, width 3, so the area is 30." },
      ],
    },
  },
  english: {
    title: "Persuasive writing: evidence and linking words",
    instructions: "Answer in full sentences.",
    questions: [
      { text: "Write one sentence that gives evidence for: 'Teenagers need more sleep than adults.' Say where the evidence comes from.", marks: 2, answer: "Any sentence with a named source, study or organisation.", working: "Award 1 for a relevant fact and 1 for naming a source." },
      { text: "Join these two sentences with a linking phrase: 'Students need sleep.' 'Later starts help them concentrate.'", marks: 2, answer: "For example: 'Students need sleep, so a later start helps them concentrate.'", working: "Award 1 for a suitable linking word or phrase and 1 for correct punctuation." },
      { text: "Name two linking phrases that start a new paragraph in a persuasive essay.", marks: 2, answer: "For example: 'Another reason', 'First', 'Furthermore', 'This matters because'.", working: "1 mark each." },
      { text: "Write a rebuttal sentence for: 'Some people say a later start leaves less time after school.'", marks: 3, answer: "A sentence that admits the point then answers it, e.g. 'However, finishing later still leaves time for sport because the school could shorten lunch.'", working: "1 for acknowledging, 1 for turning it round, 1 for a reason." },
    ],
  },
};

/** Homework 6 as the PDF shows it: eight one-mark questions, four right. */
export const SAMPLE_MARKED_HW6: MarkWorkOutput = {
  overview:
    "Mia got 4 of 8, matching the tutor's marks. Every error is in brackets or negatives: she does not multiply the second term, and she drops the sign when subtracting.",
  items: [
    { label: "Q1", studentAnswer: "3x = 15, x = 5", marksAwarded: 1, marksAvailable: 1, feedback: "Correct. Good use of inverse operations." },
    { label: "Q2", studentAnswer: "2x + 4 = 18, x = 7", marksAwarded: 0, marksAvailable: 1, feedback: "The 2 must multiply the 4 as well: 2 x 4 = 8. So 2x + 8 = 18 and x = 5." },
    { label: "Q3", studentAnswer: "5x = 13 - 7 = 6, x = 1.2", marksAwarded: 0, marksAvailable: 1, feedback: "Sign error. Add 7 to both sides to get 5x = 20, so x = 4. Check: 5 x 4 - 7 = 13." },
    { label: "Q4", studentAnswer: "-4x - 3 = 8, x = -2.75", marksAwarded: 0, marksAvailable: 1, feedback: "-4 x -3 = +12, not -3. So -4x + 12 = 8 and x = 1. A negative times a negative is positive." },
    { label: "Q5", studentAnswer: "6x - 1 = 2x + 9, x = 2.5", marksAwarded: 0, marksAvailable: 1, feedback: "3 x -1 = -3, not -1, and 2 x 9 = 18. Then 4x = 21 and x = 5.25. Nicely balanced once it was set up." },
    { label: "Q6", studentAnswer: "x/4 = 4, x = 16", marksAwarded: 1, marksAvailable: 1, feedback: "Correct. Clear working." },
    { label: "Q7", studentAnswer: "-2x = 8, x = -4", marksAwarded: 1, marksAvailable: 1, feedback: "Correct. Careful with the negative sign, and you were." },
    { label: "Q8", studentAnswer: "x + 2 = 15, x = 13", marksAwarded: 1, marksAvailable: 1, feedback: "Correct. Multiplying both sides by 3 was the right move." },
  ],
  strengths: "Strong on the 'undo' steps and on fractions.",
  nextSteps: "Expand brackets on a separate line before anything else, and check every answer by substituting it back.",
};

export const SAMPLE_MARKED_ESSAY: MarkWorkOutput = {
  overview:
    "A clear, well-organised draft with a strong hook and thesis. The body paragraphs state reasons but give no evidence, and the counter-argument has no rebuttal.",
  items: [
    { label: "Introduction", studentAnswer: "Opens with a question; thesis: start at 9:30am", marksAwarded: 2, marksAvailable: 2, feedback: "A great hook and a clear thesis." },
    { label: "Body paragraph 1: sleep", studentAnswer: "Teenagers release melatonin later at night", marksAwarded: 1, marksAvailable: 3, feedback: "Good reason, but where did the melatonin fact come from? Add a source or a study." },
    { label: "Body paragraph 2: health and mood", studentAnswer: "More sleep means calmer, less stressed students", marksAwarded: 1.5, marksAvailable: 3, feedback: "Add one piece of evidence, and a linking phrase such as 'Another reason' at the start." },
    { label: "Counter-argument", studentAnswer: "An earlier start leaves time for sport and jobs", marksAwarded: 1.5, marksAvailable: 3, feedback: "You raised the other side well. Now win the reader back with a clear rebuttal sentence." },
    { label: "Conclusion", studentAnswer: "Trial the 9:30 start for a term", marksAwarded: 2, marksAvailable: 2, feedback: "A strong, practical ending." },
  ],
  strengths: "Clear thesis, a good hook, and she explains her ideas well.",
  nextSteps: "Practise adding a named source to a claim, then a rebuttal sentence. Check spelling of 'concentrate' and 'definitely'.",
};

export const SAMPLE_CONTEXT = [
  "Year 8 student, tutored on Tuesdays in Maths, Science and English.",
  "Maths: strong on inverse operations, makes sign errors in brackets and negatives.",
  "English: clear thesis, needs evidence and linking words in body paragraphs.",
];
