# Testing Tutor Prep with the sample student (Mia Hartley)

Everything here is fake test data. There are three layers, from fastest to most realistic.

## 0. Already loaded for you: the two sample lessons

The first time the app starts after this was added, it loads two made-up lessons for **Mia Hartley (test)**, so every feature has something to show without any set-up. It uses no AI and no API calls. It runs once. To load it again (it only adds what's missing), use **Settings, Testing, Add the sample Maths and English lessons again**.

| | Maths lesson | English lesson |
|---|---|---|
| **Lesson Log** | "Linear graphs: gradient and y-intercept (Maths)", 3 files attached | "Persuasive essay draft 3: evidence and linking words (English)", 1 file attached |
| **Calendar** | One done 3 days ago, one booked in 4 days | One done 2 days ago, one booked in 5 days |
| **Planning Mode** | Next lesson filled in (linear graphs, all six sections), and the two-week plan with both subjects | (same two-week plan) |
| **Materials** | A worksheet with Support and Stretch versions (equations with brackets) | A quiz with no versions yet, so you can press "Make support & stretch versions" |
| **Mark work** | Homework 6 already marked, 4 of 8 | The essay draft already marked, 8 of 13 |
| **Files** | `03`, `08`, `10` in a "Maths" folder, each with a summary | `05` in an "English" folder |

You land on Mia's workspace. Everything above is editable, so you can change marks, delete entries and so on.

New features to try on this data:
- [ ] In **Lesson Log**, each entry shows its files. Click a file name to see its summary. Press **Upload lesson files and sheets** on an entry and pick any file: it is attached and appears in Mia's folder list.
- [ ] Press **New entry**, then **Upload lesson files and sheets** inside the form, then **Save entry**: the files stay attached.
- [ ] Use **Attach an uploaded file…** to attach a file that's already in the app. **×** detaches it without deleting the file.
- [ ] **Saved files:** close the app completely and open it again. The files are still in the left panel, in the same folders, and clicking one still shows its summary. In **Mark work**, pick one: it still works.
- [ ] Remove a file with its **x** in the left panel, restart: it stays gone.
- [ ] **Settings, Saved files, Delete all uploaded files**: all files go, but the log, plans, worksheets and marked work stay.

## 1. Automated checks (no API key, about 2 seconds)

```
npm test
```

What they cover, and what a failure means:

| Test file | Checks | If it fails |
|---|---|---|
| `tests/tutorFixtures.test.ts` | All 10 files in this folder still parse; the sample lesson log matches `06_tutor_session_log.md` date for date; folder guesses from file names | A file was changed or the parser broke |
| `tests/tutorLogic.test.ts` | Calendar grid and dates, log ordering, material and marking maths (marks clamped, totals computed in code), student file isolation | Logic in `src/lib/tutor.ts` or `src/lib/workspace.ts` changed |
| `tests/sampleLessons.test.ts` | The two sample lessons: content is consistent (Homework 6 is 4 of 8, answers are right), loads into every store, runs once, never doubles up | The sample content or the loader changed |
| `tests/documentStore.test.ts` | Saved files survive a restart in order, removal is permanent, damaged files are skipped, ids can't escape the folder | File saving broke |
| `tests/aiMaterials.test.ts` | The worksheet, support/stretch and marking calls send the right documents, topic, level and student notes (AI is faked) | A prompt or request changed |

Also run `npm run typecheck`.

## 2. Load the sample student (one click, needs your API key)

1. `npm run dev`, then open **Settings** (bottom of the left panel).
2. Under **Testing (development only)** press **Load Mia test pack**.

This adds **Mia Hartley (test)** under Tutor Prep, fills her lesson log (6 sessions) and calendar (6 past, 4 upcoming Tuesdays), and uploads all 10 files through the real upload path. It is safe to press again: nothing is duplicated.

Expected after loading (allow about 20 seconds for the AI to read the files):

- The "Where should these go?" window appears listing 10 files. Each has a 2 to 4 sentence summary, is in Tutor Prep for Mia, and has a folder (for example Homework, Notes, Reports).
- Mia's files show only when Mia is selected. Click **General**: the list is empty.
- **Context and focus** shows short notes about Mia (Year 8, tutored on Tuesdays, brackets and negatives as the weak spot).

## 3. Manual checklist

Select **Mia Hartley (test)** first. Tick as you go.

### Lesson Log
- [ ] **Lesson Log** shows 6 entries, newest (17 Nov) first.
- [ ] 29 Sep says "Negatives in brackets (Homework 6, 4/8)", as in file 06.
- [ ] **New entry**, fill it in, **Save entry**: it appears at the top. **Edit** and **Delete** work.
- [ ] **Use in next lesson plan** on 17 Nov opens Planning Mode with the next-lesson notes filled in.
- [ ] **Copy log**, paste somewhere: Markdown with all entries.
- [ ] Switch to **General**: the log is empty (no leaking between students).
- [ ] Close and reopen the app: the log is still there.

### Calendar
- [ ] **Calendar** shows lessons on Tuesdays: past ones in Sep, Oct and Nov, four coming up in December.
- [ ] **Coming up** lists the next lessons, soonest first.
- [ ] Click an empty day, **Add lesson** for Mia: it appears in that cell and in Coming up.
- [ ] Click a lesson, **Plan this lesson**: Planning Mode opens on Next lesson with the date and topic filled in.
- [ ] Click a lesson, **Log this lesson**: Lesson Log opens with a new entry already filled in with the date and topic.
- [ ] Add a second student (+ in Students), add a lesson for them: a different colour. Tick **Only Mia** to hide it.
- [ ] Previous and next month buttons and **Today** work. Today is highlighted.

### Materials: worksheets and quizzes
- [ ] **Materials**, **Worksheets & quizzes**. Topic "Equations with brackets and negatives", 8 questions, Standard, "Use Mia's files and lesson log" ticked, **Make worksheet**.
- [ ] Questions target brackets and negatives (Mia's gaps in files 01, 03 and 06), ordered easy to hard.
- [ ] **Show answers** reveals answers and working. **Copy for student** has no answers. **Copy with answers** has them. **Save as file** writes a .md.
- [ ] Untick "Use Mia's files and lesson log" and make another: it is generic, with nothing about Mia.
- [ ] Make a **Quiz** with 5 questions: shorter questions.
- [ ] **Make support & stretch versions**: Support and Stretch tabs appear. Support has smaller steps and hints, Stretch has multi-step and "explain why" questions, with the same number of questions.
- [ ] Reload the app: all the sheets are still there.

### Materials: mark work
Use **Mark work**, pick a file, press **Mark work**.

| Student's work | Marking guide | What to expect |
|---|---|---|
| `03_homework6_linear_equations_mia_marked.pdf` | none | 8 items. Q2, Q3, Q4 and Q5 lose marks, as in the file (4 of 8 correct). The AI judges Mia's working itself and may note where it disagrees with the tutor's red marks. |
| `05_english_persuasive_essay_draft.txt` | none | Feedback by paragraph. Asks for evidence for the melatonin claim and for linking words (as the teacher comment does). |
| `04_science_prac3_acids_bases_lab_report.docx` | none | Feedback on the conclusion: explains what happened but not why. |
| `10_homework6_handwritten_photo.png` | `03_homework6...pdf` | Reads the handwriting, marks the same eight questions. The photo is the hard case: check the transcribed answers against the picture. |

- [ ] Change a mark: the total and percentage update, and the colour bar follows (green, amber, red).
- [ ] Try to type a mark above the maximum: it is held at the maximum.
- [ ] Edit some feedback, **Copy feedback**: your edits are in the copy.
- [ ] **Add to lesson log**: a "Marked: ..." entry appears in the Lesson Log.

### Isolation (the important one)
- [ ] Add a student "Leo". Upload any file while Leo is selected. Mia's file list does not show it, and Leo's does not show Mia's.
- [ ] While Leo is selected, ask the chat "What do you know about Mia?" It should say it has nothing about her.
- [ ] Make a worksheet as Leo: it uses nothing from Mia's log.
- [ ] Remove Leo (x beside the name): his files, log, lessons and sheets go. Mia's stay.

### If something looks wrong
Note which step, what you saw, and what you expected. The file names above are the exact inputs, so any problem can be reproduced with the same file.
