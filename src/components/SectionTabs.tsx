import { SECTION_IDS, SECTIONS } from "../lib/sections";
import { useSection } from "../store/section";

/** Exam Prep | Tutor Prep, like browser tabs: sharp edges, the selected one a shade lighter. */
export function SectionTabs() {
  const { section, setSection } = useSection();

  return (
    <div role="tablist" className="flex border-b border-line">
      {SECTION_IDS.map((id, i) => {
        const selected = id === section;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => setSection(id)}
            className={`flex-1 px-3 py-2.5 text-sm font-medium ${i > 0 ? "border-l border-line" : ""} ${
              selected ? "bg-surface text-ink" : "text-muted hover:text-ink"
            }`}
          >
            {SECTIONS[id].label}
          </button>
        );
      })}
    </div>
  );
}
