import { useState, type FormEvent } from "react";
import { endTime, isoDate, lessonsByDay, monthGrid, upcoming, type CalendarLesson } from "../lib/tutor";
import { workspaceKey } from "../lib/workspace";
import { useCalendar } from "../store/calendar";
import { usePlanning } from "../store/planning";
import { useStudents } from "../store/students";
import { useTutorView } from "../store/tutorView";
import { BoardHeader, CARD, FIELD, Label, SMALL_BUTTON } from "./formStyles";
import { Modal } from "./Modal";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** A steady colour per student, so lessons are easy to tell apart at a glance. */
function hue(studentId: string | undefined): number {
  if (!studentId) return 220;
  let h = 0;
  for (const c of studentId) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}

type Editing = { lesson: CalendarLesson } | { date: string };

function LessonDialog({ editing, onClose }: { editing: Editing; onClose(): void }) {
  const students = useStudents((s) => s.students);
  const activeId = useStudents((s) => s.activeId);
  const existing = "lesson" in editing ? editing.lesson : undefined;
  const [studentId, setStudentId] = useState(existing ? existing.studentId ?? "" : activeId ?? "");
  const [date, setDate] = useState(existing?.date ?? ("date" in editing ? editing.date : ""));
  const [time, setTime] = useState(existing?.time ?? "16:00");
  const [minutes, setMinutes] = useState(existing?.minutes ?? 60);
  const [topic, setTopic] = useState(existing?.topic ?? "");
  const { add, update, remove } = useCalendar.getState();

  function save(e: FormEvent) {
    e.preventDefault();
    const lesson = { studentId: studentId || undefined, date, time, minutes: Math.max(5, minutes || 60), topic: topic.trim() };
    if (existing) update(existing.id, lesson);
    else add(lesson);
    onClose();
  }

  /** Opens another tool for this lesson, in that student's workspace. */
  function openTool(tool: "plan" | "log") {
    useStudents.getState().select(studentId || undefined);
    if (tool === "plan") {
      usePlanning.getState().updateShort(workspaceKey("lesson", studentId || undefined), { date, topic });
      usePlanning.getState().setTab("short");
      useTutorView.getState().go("plan");
    } else {
      useTutorView.getState().go("log", { date, topic });
    }
    onClose();
  }

  return (
    <Modal label={existing ? "Edit lesson" : "Add lesson"} onClose={onClose} className="max-w-md">
      <form onSubmit={save} className="space-y-4 p-6">
        <h2 className="text-lg font-semibold">{existing ? "Lesson" : "Add a lesson"}</h2>
        <div>
          <Label>Student</Label>
          <select className={FIELD} value={studentId} onChange={(e) => setStudentId(e.target.value)}>
            <option value="">No student</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <Label>Date</Label>
            <input type="date" required className={FIELD} value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <Label>Time</Label>
            <input type="time" required className={FIELD} value={time} onChange={(e) => setTime(e.target.value)} />
          </div>
          <div>
            <Label>Minutes</Label>
            <input type="number" min={5} step={5} className={FIELD} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} />
          </div>
        </div>
        <div>
          <Label>Topic</Label>
          <input className={FIELD} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="What's planned?" autoFocus={!existing} />
        </div>

        {existing && (
          <div className="flex gap-3 text-sm">
            <button type="button" onClick={() => openTool("plan")} className="text-accent hover:underline">
              Plan this lesson
            </button>
            <button type="button" onClick={() => openTool("log")} className="text-accent hover:underline">
              Log this lesson
            </button>
          </div>
        )}

        <div className="flex items-center justify-between">
          {existing ? (
            <button
              type="button"
              onClick={() => {
                remove(existing.id);
                onClose();
              }}
              className="text-sm text-muted hover:text-red-500 hover:underline"
            >
              Delete lesson
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className={SMALL_BUTTON}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Save
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

/** Tutor Prep's calendar: every lesson across the month, with a way to jump into planning or logging one. */
export function CalendarBoard() {
  const now = new Date();
  const [cursor, setCursor] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const [onlyActive, setOnlyActive] = useState(false);
  const [editing, setEditing] = useState<Editing>();
  const allLessons = useCalendar((s) => s.lessons);
  const students = useStudents((s) => s.students);
  const activeId = useStudents((s) => s.activeId);
  const active = students.find((s) => s.id === activeId);

  const lessons = onlyActive && activeId ? allLessons.filter((l) => l.studentId === activeId) : allLessons;
  const byDay = lessonsByDay(lessons);
  const weeks = monthGrid(cursor.year, cursor.month);
  const today = isoDate(now);
  const nameOf = (id?: string) => students.find((s) => s.id === id)?.name;
  const monthName = new Date(cursor.year, cursor.month, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const step = (by: number) => {
    const d = new Date(cursor.year, cursor.month + by, 1);
    setCursor({ year: d.getFullYear(), month: d.getMonth() });
  };

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-5xl space-y-5 px-6 py-8">
        <BoardHeader badge="Calendar" title={monthName}>
          {active && (
            <label className="flex items-center gap-2 text-sm text-muted">
              <input type="checkbox" checked={onlyActive} onChange={(e) => setOnlyActive(e.target.checked)} className="size-4" />
              Only {active.name}
            </label>
          )}
          <button type="button" onClick={() => step(-1)} className={SMALL_BUTTON} aria-label="Previous month">
            ‹
          </button>
          <button type="button" onClick={() => setCursor({ year: now.getFullYear(), month: now.getMonth() })} className={SMALL_BUTTON}>
            Today
          </button>
          <button type="button" onClick={() => step(1)} className={SMALL_BUTTON} aria-label="Next month">
            ›
          </button>
          <button type="button" onClick={() => setEditing({ date: today })} className="btn-primary">
            Add lesson
          </button>
        </BoardHeader>

        <div className="grid grid-cols-[1fr_15rem] gap-5">
          <div className="border border-line">
            <div className="grid grid-cols-7 border-b border-line bg-panel text-center text-xs font-semibold text-muted">
              {WEEKDAYS.map((d) => (
                <div key={d} className="py-1.5">
                  {d}
                </div>
              ))}
            </div>
            {weeks.map((week, wi) => (
              <div key={wi} className="grid grid-cols-7">
                {week.map((cell) => (
                  <div
                    key={cell.iso}
                    onClick={() => setEditing({ date: cell.iso })}
                    className={`min-h-24 cursor-pointer border-r border-b border-line p-1 last:border-r-0 hover:bg-raised ${cell.inMonth ? "bg-surface" : "bg-panel"}`}
                  >
                    <div className={`mb-1 text-xs tabular-nums ${cell.iso === today ? "inline-block rounded-full bg-accent px-1.5 font-semibold text-accent-contrast" : cell.inMonth ? "" : "text-muted/60"}`}>
                      {cell.day}
                    </div>
                    <div className="space-y-1">
                      {(byDay.get(cell.iso) ?? []).map((l) => (
                        <button
                          key={l.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditing({ lesson: l });
                          }}
                          style={{ borderLeftColor: `hsl(${hue(l.studentId)} 60% 50%)` }}
                          className="block w-full truncate border-l-[3px] bg-raised px-1.5 py-0.5 text-left text-[11px] leading-4 hover:bg-line"
                          title={`${l.time}–${endTime(l.time, l.minutes)} ${nameOf(l.studentId) ?? ""} ${l.topic}`}
                        >
                          <span className="tabular-nums text-muted">{l.time}</span> {nameOf(l.studentId)?.split(" ")[0] ?? ""} {l.topic}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>

          <aside className={`${CARD} h-fit`}>
            <h2 className="eyebrow mb-2 text-muted">Coming up</h2>
            {upcoming(lessons, today).length === 0 && <p className="text-sm text-muted">Nothing booked. Click a day to add a lesson.</p>}
            <ul className="space-y-2.5">
              {upcoming(lessons, today).map((l) => (
                <li key={l.id}>
                  <button type="button" onClick={() => setEditing({ lesson: l })} className="w-full text-left text-sm hover:text-accent">
                    <div className="font-medium">{nameOf(l.studentId) ?? "Lesson"}</div>
                    <div className="text-xs text-muted">
                      {l.date} · {l.time}–{endTime(l.time, l.minutes)}
                    </div>
                    {l.topic && <div className="truncate text-xs">{l.topic}</div>}
                  </button>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      </div>

      {editing && <LessonDialog editing={editing} onClose={() => setEditing(undefined)} />}
    </div>
  );
}
