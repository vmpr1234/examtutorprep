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
  doc: UploadedDoc;
  onRemove(): void;
}

export function DocumentCard({ doc, onRemove }: Props) {
  const Icon = doc.type === "image" ? ImageIcon : FileIcon;
  const detail =
    doc.pages !== undefined
      ? `${TYPE_LABELS[doc.type]} · ${doc.pages} ${doc.pages === 1 ? "page" : "pages"}`
      : TYPE_LABELS[doc.type];

  return (
    <div className="group flex items-center gap-3 rounded-xl border border-line bg-raised px-3 py-2.5 shadow-sm">
      <div className={`shrink-0 ${TYPE_TINTS[doc.type]}`}>
        <Icon width={22} height={22} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium" title={doc.name}>
          {doc.name}
        </div>
        <div className="text-xs text-muted">{detail}</div>
      </div>
      <button
        type="button"
        onClick={onRemove}
        className="shrink-0 rounded-md p-1 text-muted opacity-60 hover:bg-panel hover:text-ink hover:opacity-100 focus-visible:opacity-100 group-hover:opacity-100"
        aria-label={`Remove ${doc.name}`}
        title="Remove"
      >
        <CloseIcon width={16} height={16} />
      </button>
    </div>
  );
}
