import { pagesLabel } from "../lib/documents";
import type { UploadedDoc } from "../lib/types";
import { CloseIcon, FileIcon, ImageIcon } from "./icons";

const TYPE_LABELS: Record<UploadedDoc["type"], string> = {
  pdf: "PDF",
  docx: "Word",
  txt: "Text",
  md: "Markdown",
  image: "Image",
};

const TYPE_TINTS: Record<UploadedDoc["type"], string> = {
  pdf: "text-red-600 dark:text-red-400",
  docx: "text-blue-600 dark:text-blue-400",
  txt: "text-muted",
  md: "text-muted",
  image: "text-emerald-600 dark:text-emerald-400",
};

interface Props {
  doc: UploadedDoc & { analysing?: boolean };
  onOpen(): void;
  onRemove(): void;
}

export function DocumentCard({ doc, onOpen, onRemove }: Props) {
  const Icon = doc.type === "image" ? ImageIcon : FileIcon;
  const detail =
    doc.pages !== undefined ? `${TYPE_LABELS[doc.type]} · ${pagesLabel(doc.pages)}` : TYPE_LABELS[doc.type];

  return (
    <div className="group flex items-center gap-3 rounded-xl border border-line bg-raised px-3 py-2.5 shadow-sm hover:border-accent/60">
      <div className={`shrink-0 ${TYPE_TINTS[doc.type]}`}>
        <Icon width={22} height={22} />
      </div>
      <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left" title="Summary and where it's used">
        <div className="truncate text-sm font-medium" title={doc.name}>
          {doc.name}
        </div>
        <div className="text-xs text-muted">{doc.analysing ? "Reading…" : detail}</div>
      </button>
      <button
        type="button"
        onClick={onRemove}
        className="shrink-0 rounded-md p-1 text-muted opacity-60 hover:bg-panel hover:text-ink hover:opacity-100 focus-visible:opacity-100 group-hover:opacity-100"
        aria-label={`Remove ${doc.name}`}
        title="Remove from here"
      >
        <CloseIcon width={16} height={16} />
      </button>
    </div>
  );
}
