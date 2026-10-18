import { memo } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import type { ChatMessage } from "../lib/chat";
import { normaliseMathDelimiters } from "../lib/markdown";

const markdownComponents: Components = {
  // Main opens these in the system browser.
  a: ({ node: _node, ...props }) => <a {...props} target="_blank" rel="noreferrer" />,
};

const Markdown = memo(function Markdown({ text }: { text: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm, remarkMath]}
      rehypePlugins={[[rehypeKatex, { throwOnError: false }]]}
      components={markdownComponents}
    >
      {normaliseMathDelimiters(text)}
    </ReactMarkdown>
  );
});

export function ChatMessageView({ message }: { message: ChatMessage }) {
  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[80%] rounded-2xl bg-panel px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className="text-[15px]">
      {message.content && (
        <div className="prose max-w-none text-ink dark:prose-invert prose-headings:text-ink prose-strong:text-ink prose-code:text-ink prose-pre:bg-panel prose-pre:text-ink">
          <Markdown text={message.content} />
        </div>
      )}
      {message.status === "streaming" && !message.content && (
        <div className="flex items-center gap-2 text-sm text-muted">
          <span className="flex gap-1">
            <span className="size-1.5 animate-bounce rounded-full bg-muted [animation-delay:-0.3s]" />
            <span className="size-1.5 animate-bounce rounded-full bg-muted [animation-delay:-0.15s]" />
            <span className="size-1.5 animate-bounce rounded-full bg-muted" />
          </span>
          Thinking…
        </div>
      )}
      {message.status === "error" && (
        <div className="mt-2 rounded-xl border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
          {message.error}
        </div>
      )}
    </div>
  );
}
