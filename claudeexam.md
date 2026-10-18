# Exam Prep Assistant — Prototype 1

## What we're building

A desktop application (packaged as an installable executable for Windows and macOS) that helps a student prepare for exams. The student uploads study documents (past papers, practice exams, notes), chats with an AI assistant about them, and can switch into **Marking Mode**, where the assistant walks through an exam question by question, marks each answer against a marking criteria, and finishes with a score and a revision summary.

This is **prototype 1**. Keep the architecture simple and modular so features can be added later. Prefer working, clean code over completeness.

---

## Tech stack

| Concern | Choice | Notes |
|---|---|---|
| Shell | **Electron** | Produces a real executable. Use `electron-builder` for packaging (`.exe` installer on Windows, `.dmg` on macOS). |
| UI | **React + TypeScript + Vite** | Single-window app. |
| Styling | **Tailwind CSS** | |
| AI | **Anthropic API** via the official `@anthropic-ai/sdk` | Default model: `claude-sonnet-5-5`. Keep the model name in one config constant. |
| Document parsing | PDFs: send natively to the API as `document` content blocks. DOCX: `mammoth` (extract text). TXT/MD: read as text. Images (PNG/JPG): send as `image` content blocks. | |
| State | React state + a small store (Zustand) | No database in prototype 1. |

### Security rules (must follow)
- **All API calls happen in the Electron main process**, never in the renderer. The renderer talks to main through a typed `contextBridge` / IPC API.
- `contextIsolation: true`, `nodeIntegration: false`, sandboxed renderer.
- The user enters their own Anthropic API key on first launch (settings screen). Store it with Electron `safeStorage` (OS-level encryption). **Never hard-code an API key** or commit one to the repo.
- Never log document contents or the API key.

---

## Layout and appearance

One main window with three regions:

```
┌───────────────┬─────────────────────────────────────────┐
│  Documents    │                                         │
│  sidebar      │           Conversation area             │
│               │   (messages, question cards, results)   │
│  [doc card]   │                                         │
│  [doc card]   │                                         │
│               │  ┌───────────────────────────────────┐  │
│  [+ Upload]   │  │ Message box                       │  │
│               │  │ [📎]                         [➤] │  │
│               │  └───────────────────────────────────┘  │
│               │        [ Marking Mode ]                  │
└───────────────┴─────────────────────────────────────────┘
```

### Message box style
A clean, modern chat input in the style of popular AI chat apps (do **not** copy any company's logos, names or branding):
- Large rounded container (≈16px radius), soft 1px border, subtle shadow, warm off-white background in light mode; dark mode variant.
- Multi-line textarea that auto-grows up to ~8 lines, then scrolls.
- Placeholder: *"Ask about your documents…"*
- Bottom-left: paperclip button to attach/upload documents.
- Bottom-right: circular send button, disabled when empty. **Enter** sends, **Shift+Enter** inserts a newline.
- Assistant replies render **Markdown and LaTeX math** (use `react-markdown` + `remark-math` + `rehype-katex`) since exam answers often contain equations.
- Stream assistant responses token by token.

### Marking Mode button
- Sits directly **below** the message box, centred, pill-shaped.
- Label: **Marking Mode**. When active, the label changes to **Exit Marking Mode** and the button is highlighted; a small "Marking Mode" badge also appears above the conversation.
- Disabled (with a tooltip "Upload a document first") when no documents are uploaded.

---

## Feature 1 — Document upload

- Upload via the paperclip button, the sidebar "+ Upload" button, or drag-and-drop onto the window.
- Supported: PDF, DOCX, TXT, MD, PNG, JPG. Reject others with a friendly message.
- Each uploaded file appears as a **document card** in the sidebar: file icon, name, page count (if known), and a remove (×) button.
- Size limit: 30 MB per file; show a clear error if exceeded.
- Parsed content is kept in memory for the session.

## Feature 2 — Normal chat mode

- The user chats with the assistant about the uploaded documents.
- All uploaded documents are included as context by default.
- Typical requests the assistant must handle well:
  - "Give me 5 practice questions on chapter 3."
  - "Explain question 4b."
  - "Quiz me on the topics in these notes."
- System prompt for normal mode: the assistant is a supportive exam tutor; it bases questions and explanations on the uploaded documents and says so when something isn't covered by them.

---

## Feature 3 — Marking Mode

### 3.1 Choosing documents
When the user presses **Marking Mode**:

- **Exactly one document uploaded** → use it automatically. Skip selection.
- **Multiple documents uploaded** → show a **Document Picker** dialog:
  - Each document is a card with a **small square checkbox in its top-right corner**.
  - The user can select one or several.
  - **Order = click order.** When a box is ticked it shows its position number (1, 2, 3…) instead of a tick, so the order is visible. Unticking a document renumbers the rest. Also allow drag-to-reorder in a "Selected" strip at the bottom.
  - Each selected document gets a **role** dropdown, auto-guessed by the AI but editable:
    - **Exam paper** — contains the questions to be answered (at least one required).
    - **Marking guide / answer key** — official solutions or marking scheme (optional).
    - **Reference notes** — background material (optional).
  - "Start" button (disabled until at least one Exam paper is selected) and "Cancel".
  - Documents marked as Exam paper are worked through in the chosen order, one after another, as one continuous session.

### 3.2 Extracting questions
Before starting, the assistant reads the exam paper(s) and builds a **question list** (structured JSON, see §5): question number, sub-parts, question text, marks available (if stated), and topic.

- Sub-questions (e.g. 3a, 3b) are separate items.
- If marks aren't stated, the assistant estimates them and labels them "estimated".
- If no marking guide was supplied, the assistant writes its own model solution and marking criteria for each question and tells the user once, at the start: *"No marking guide provided — I'll mark against my own worked solutions."*
- Show the question list to the user in a compact, collapsible panel.

### 3.3 Choosing where to start
The assistant asks: *"Which question would you like to start with?"* and shows quick-pick chips: **Start from Q1**, plus one chip per question. The user may also type a question number. Default is Q1.

### 3.4 The question loop
For each question:

1. The assistant shows a **Question card**: number, full question text, marks available.
2. Below it, an **Answer box** appears (separate from the normal chat box): multi-line, supports LaTeX-style typing, and has an **attach image** button so the user can upload a photo of handwritten working. Buttons: **Submit answer**, **Skip**, **Hint**.
   - While an answer box is active, the normal message box remains usable for side questions ("what does this word mean?") without submitting an answer.
3. On **Submit**, the assistant marks the answer and shows a **Marking card**:
   - Verdict: **Correct**, **Partially correct**, or **Incorrect**.
   - Marks awarded, e.g. `3 / 4`.
   - **Marking criteria checklist**: each criterion (method steps, correct formula, working shown, units, final answer) with ✓ or ✗ and the marks for it. This is shown for **every** answer, not only correct ones — a correct final answer with no valid method doesn't get full marks, and an incorrect final answer with good method earns method marks.
   - Brief feedback: what was done well and what went wrong.
   - The model solution, collapsed by default ("Show worked solution").
4. Buttons: **Next question**, **Try again** (re-answer this question; only the latest attempt counts, but the number of attempts is recorded).
5. **Skip** records the question as skipped (0 marks) and moves on. **Hint** gives a nudge without the answer; using a hint is noted in the results but doesn't change marks.
6. Continue through all questions in order. If the user started partway through, after the last question offer to go back and do the earlier ones, or finish now.

### 3.5 Finishing the exam
The exam ends when all questions are answered/skipped or the user clicks **Finish exam** (always visible in Marking Mode; asks for confirmation). Show a **Results view**:

1. **Score**: total marks and percentage, e.g. `42 / 60 (70%)`, with a simple progress bar.
2. **Summary**: a short paragraph on overall performance.
3. **Topics to revise**: ranked list (weakest first), each with marks lost in that topic and a one-line suggestion of what to study, referring to the uploaded notes where possible.
4. **Question-by-question breakdown**: a table/accordion listing each question with marks, verdict, what was right, what was wrong, and whether a hint/retry was used.
5. Buttons: **Retry incorrect questions**, **Export results** (Markdown file), **Exit Marking Mode**.

Exiting Marking Mode returns to normal chat; the results stay visible in the conversation history.

---

## 4. AI integration details

- Implement an `ai/` module in the main process with separate functions, each with its own system prompt:
  - `chat(messages, documents)` — normal tutor chat (streamed).
  - `classifyDocuments(documents)` — guess each document's role.
  - `extractQuestions(examDocs, guideDocs)` — returns the question list.
  - `markAnswer(question, criteria, userAnswer, attachments)` — returns a marking result.
  - `summariseResults(results)` — returns score summary and revision topics.
- `extractQuestions`, `markAnswer` and `summariseResults` must return **structured JSON** (use tool use / JSON output with a schema) and be validated with **zod**. On invalid output, retry once, then show a friendly error.
- Use **prompt caching** on the document content blocks, since the same documents are resent on every call in a session.
- Marking prompts must instruct the model to: mark strictly against the criteria; award method marks; never reveal the answer in a hint; be encouraging but honest.
- Handle errors gracefully: missing/invalid API key, network failure, rate limits (retry with backoff), documents too large.

## 5. Core data types

```ts
type DocRole = "exam" | "guide" | "notes";

interface UploadedDoc {
  id: string;
  name: string;
  type: "pdf" | "docx" | "txt" | "md" | "image";
  role?: DocRole;
  pages?: number;
}

interface ExamQuestion {
  id: string;            // e.g. "3b"
  sourceDocId: string;
  text: string;
  marks: number;
  marksEstimated: boolean;
  topic: string;
  criteria: { description: string; marks: number }[];
  modelSolution: string;
}

interface MarkResult {
  questionId: string;
  verdict: "correct" | "partial" | "incorrect" | "skipped";
  marksAwarded: number;
  criteria: { description: string; met: boolean; marks: number }[];
  whatWentWell: string;
  whatWentWrong: string;
  attempts: number;
  hintUsed: boolean;
}

interface ExamSummary {
  totalMarks: number;
  marksAwarded: number;
  percentage: number;
  overview: string;
  topicsToRevise: { topic: string; marksLost: number; suggestion: string }[];
}
```

---

## Project structure

```
/electron        main process: window, IPC, ai/, document parsing, key storage
/src             React renderer
  /components    MessageBox, MarkingModeButton, DocumentSidebar, DocumentPicker,
                 QuestionCard, AnswerBox, MarkingCard, ResultsView
  /store         Zustand stores (documents, chat, marking session)
  /lib           shared types, zod schemas
```

## Build and run
- `npm run dev` — run in development with hot reload.
- `npm run build` — build and package the executable with electron-builder.
- `npm test` — unit tests (Vitest) for document parsing, zod schemas and marking-session state logic (mock the API).

## Out of scope for prototype 1
Saving sessions between launches, user accounts, timed exams, multiple exam profiles, cloud sync, OCR beyond what the API does natively. Structure the code so these can be added later.

## Definition of done
- App launches from a packaged executable.
- User can set an API key, upload documents, chat, and generate practice questions.
- Marking Mode works end to end with one document and with multiple documents (picker, ordering, roles).
- Every answer gets a marking card with criteria; the results view shows score, summary, topics to revise and a per-question breakdown.
