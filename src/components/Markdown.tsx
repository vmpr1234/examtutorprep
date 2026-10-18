import { memo } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { normaliseMathDelimiters } from "../lib/markdown";

const components: Components = {
  // Main opens these in the system browser.
  a: ({ node: _node, ...props }) => <a {...props} target="_blank" rel="noreferrer" />,
};

const PROSE =
  "prose max-w-none text-ink dark:prose-invert prose-headings:text-ink prose-strong:text-ink prose-code:text-ink prose-pre:bg-panel prose-pre:text-ink";

interface Props {
  text: string;
  className?: string;
  /** For short text inside cards: no paragraph spacing, inherits the surrounding size. */
  compact?: boolean;
}

/** Markdown with GFM and LaTeX maths. */
export const Markdown = memo(function Markdown({ text, className = "", compact = false }: Props) {
  const spacing = compact ? "prose-p:my-0 text-[length:inherit] leading-[inherit]" : "";
  return (
    <div className={`${PROSE} ${spacing} ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[[rehypeKatex, { throwOnError: false }]]}
        components={components}
      >
        {normaliseMathDelimiters(text)}
      </ReactMarkdown>
    </div>
  );
});
