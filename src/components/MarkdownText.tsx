import { Fragment, type ReactNode } from 'react';

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|\*[^*\s][^*]*\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    const key = `${keyPrefix}-${idx++}`;
    if (token.startsWith('**') || token.startsWith('__')) {
      nodes.push(
        <strong key={key} className="font-extrabold text-ink">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith('`')) {
      nodes.push(
        <code
          key={key}
          className="rounded border border-line bg-paper px-1 py-0.5 text-[13px] font-semibold text-ink"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else {
      nodes.push(<em key={key}>{token.slice(1, -1)}</em>);
    }
    lastIndex = match.index + token.length;
  }
  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

interface Block {
  type: 'p' | 'ul' | 'ol' | 'h' | 'hr' | 'quote';
  lines: string[];
  level?: number;
}

function parseBlocks(source: string): Block[] {
  const lines = source.replace(/\r/g, '').split('\n');
  const blocks: Block[] = [];
  let current: Block | null = null;

  const flush = () => {
    if (current) blocks.push(current);
    current = null;
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      flush();
      continue;
    }
    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      flush();
      blocks.push({ type: 'hr', lines: [] });
      continue;
    }
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      flush();
      blocks.push({ type: 'h', lines: [heading[2]], level: heading[1].length });
      continue;
    }
    const ul = line.match(/^\s*[-*•]\s+(.*)$/);
    if (ul) {
      if (!current || (current as Block).type !== 'ul') {
        flush();
        current = { type: 'ul', lines: [] };
      }
      (current as Block).lines.push(ul[1]);
      continue;
    }
    const ol = line.match(/^\s*\d+[.、)]\s+(.*)$/);
    if (ol) {
      if (!current || (current as Block).type !== 'ol') {
        flush();
        current = { type: 'ol', lines: [] };
      }
      (current as Block).lines.push(ol[1]);
      continue;
    }
    const quote = line.match(/^>\s?(.*)$/);
    if (quote) {
      if (!current || (current as Block).type !== 'quote') {
        flush();
        current = { type: 'quote', lines: [] };
      }
      (current as Block).lines.push(quote[1]);
      continue;
    }
    if (!current || (current as Block).type !== 'p') {
      flush();
      current = { type: 'p', lines: [] };
    }
    (current as Block).lines.push(line);
  }
  flush();
  return blocks;
}

export function MarkdownText({ text }: { text: string }) {
  const blocks = parseBlocks(text);

  return (
    <div className="space-y-2 text-[15px] leading-[1.7] text-ink tabular-nums">
      {blocks.map((block, bIdx) => {
        const key = `b-${bIdx}`;
        switch (block.type) {
          case 'h':
            return (
              <p key={key} className="pt-1 text-[15px] font-black text-ink">
                {renderInline(block.lines[0], key)}
              </p>
            );
          case 'hr':
            return <hr key={key} className="border-line" />;
          case 'ul':
            return (
              <ul key={key} className="space-y-1 pl-4">
                {block.lines.map((l, i) => (
                  <li key={`${key}-${i}`} className="list-disc marker:text-stamp">
                    {renderInline(l, `${key}-${i}`)}
                  </li>
                ))}
              </ul>
            );
          case 'ol':
            return (
              <ol key={key} className="space-y-1 pl-5">
                {block.lines.map((l, i) => (
                  <li key={`${key}-${i}`} className="list-decimal marker:font-bold marker:text-muted">
                    {renderInline(l, `${key}-${i}`)}
                  </li>
                ))}
              </ol>
            );
          case 'quote':
            return (
              <blockquote
                key={key}
                className="border-l-2 border-stamp pl-3 text-muted"
              >
                {block.lines.map((l, i) => (
                  <Fragment key={`${key}-${i}`}>
                    {i > 0 && <br />}
                    {renderInline(l, `${key}-${i}`)}
                  </Fragment>
                ))}
              </blockquote>
            );
          default:
            return (
              <p key={key}>
                {block.lines.map((l, i) => (
                  <Fragment key={`${key}-${i}`}>
                    {i > 0 && <br />}
                    {renderInline(l, `${key}-${i}`)}
                  </Fragment>
                ))}
              </p>
            );
        }
      })}
    </div>
  );
}
