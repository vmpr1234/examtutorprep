# Synthetic Year 8 student pack (Queensland): test data for Exam Prep Assistant

Everything here is FAKE. The student (Mia Hartley), school (Kookaburra Ridge State High School) and all work samples are invented for testing.

The app has two sections, and this pack covers both:

## tutor-prep/ (Tutor Prep section: the tutor uploads the student's work and lesson material)
| File | Format | What it tests |
|---|---|---|
| 01_student_profile.md | Markdown | Context extraction (learnFrom) about a student |
| 02_term3-4_maths_learning_plan.docx | DOCX with tables | Parsing of Word tables: what has been taught, what is still to learn |
| 03_homework6_linear_equations_mia_marked.pdf | PDF | Student answers and tutor corrections, mistake analysis |
| 04_science_prac3_acids_bases_lab_report.docx | DOCX | Lab report structure, misconceptions, teacher comments |
| 05_english_persuasive_essay_draft.txt | TXT | Essay feedback and inline teacher comment |
| 06_tutor_session_log.md | Markdown | Multi-session history, progress over time |
| 07_class_notes_probability_week2.md | Markdown | Lesson notes ("summarise my notes from the last lesson") |
| 08_next_lesson_plan_linear_graphs.docx | DOCX | Lesson plan generation, differentiation |
| 09_semester1_2026_school_report.pdf | PDF with table | Queensland A-E achievement grades and comments |
| 10_homework6_handwritten_photo.png | PNG (photo of handwritten working) | Image attachments and reading handwritten maths |

## exam-prep/ (Exam Prep section: the student uploads papers and notes)
| File | Format | Role in the app |
|---|---|---|
| 01_maths_term4_practice_exam.pdf | PDF | Exam paper (multiple choice, short answer, problem solving; 41 marks) |
| 02_maths_term4_marking_guide.pdf | PDF | Marking guide: answers and method-mark criteria for the same exam |
| 03_science_practice_exam_no_guide.docx | DOCX | Exam paper with NO marking guide (tests the 'I'll mark against my own worked solutions' path) |
| 04_maths_revision_notes.md | Markdown | Reference notes (for Quiz me on these notes) |
| 05_english_persuasive_writing_notes.txt | TXT | Reference notes |

## Suggested test runs
- Exam Prep: upload 01 and 02 together, check the roles are guessed as exam and guide, run Marking Mode. Then upload 03 alone, check the no-guide message appears.
- Tutor Prep: upload 01 to 10, check the context picks up Mia's strengths and gaps, ask for a summary of the 07 notes, and ask for a next lesson plan.
- Edge cases: the handwritten photo (10) in an answer box; the Science exam (03) with a mark total of 30 (check it totals correctly).

Marks in the exam papers are fixed. The Maths exam totals 41 marks and the Science exam totals 30 marks.
