// remark-math only understands $…$ and $$…$$, but models often write \(…\)
// and \[…\]. Convert those delimiters, leaving code spans and blocks alone.

const CODE = /(```[\s\S]*?(?:```|$)|`[^`\n]*`)/g;

export function normaliseMathDelimiters(markdown: string): string {
  return markdown
    .split(CODE)
    .map((part, i) => {
      // split() with a capture group puts the code matches at odd indices.
      if (i % 2 === 1) return part;
      return part
        .replace(/\\\[([\s\S]*?)\\\]/g, (_, math: string) => `$$${math}$$`)
        .replace(/\\\(([\s\S]*?)\\\)/g, (_, math: string) => `$${math}$`);
    })
    .join("");
}
