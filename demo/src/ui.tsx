import { useState, type ReactNode } from 'react';
import { Check } from 'lucide-react';

export function CopyButton({ text, label = 'Copy', className = '' }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      className={`btn btn-quiet ${className}`}
      onClick={() =>
        navigator.clipboard?.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1400);
        })
      }
    >
      {done ? (
        <>
          <Check size={14} strokeWidth={2.5} aria-hidden /> Copied
        </>
      ) : (
        label
      )}
    </button>
  );
}

export function download(name: string, text: string, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function Code({ children, lang }: { children: string; lang?: string }) {
  return (
    <div className="code">
      {lang && <span className="code-lang">{lang}</span>}
      <CopyButton text={children} className="code-copy" />
      <pre>
        <code>{children}</code>
      </pre>
    </div>
  );
}

export function SectionHead({ kicker, title, children }: { kicker: string; title: ReactNode; children?: ReactNode }) {
  return (
    <header className="section-head">
      <span className="kicker">{kicker}</span>
      <h2>{title}</h2>
      {children && <p>{children}</p>}
    </header>
  );
}

/** Minimal renderer for the Markdown that toMarkdown() produces: headings, tables, bold, code. */
export function MarkdownView({ source }: { source: string }) {
  const inline = (text: string, key: number) => {
    const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).filter(Boolean);
    return (
      <span key={key}>
        {parts.map((p, i) =>
          p.startsWith('`') ? <code key={i}>{p.slice(1, -1).replace(/\\\|/g, '|')}</code> : p.startsWith('**') ? <strong key={i}>{p.slice(2, -2)}</strong> : p.replace(/\\\|/g, '|'),
        )}
      </span>
    );
  };
  const cells = (row: string) => row.replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim());
  const lines = source.split('\n');
  const out: ReactNode[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (line.startsWith('### ')) out.push(<h4 key={i}>{line.slice(4)}</h4>);
    else if (line.startsWith('## ')) out.push(<h3 key={i}>{line.slice(3)}</h3>);
    else if (line.startsWith('|')) {
      const rows: string[] = [];
      while (i < lines.length && lines[i]!.startsWith('|')) rows.push(lines[i++]!);
      i--;
      const [head, , ...body] = rows;
      out.push(
        <div className="md-table" key={i}>
          <table>
            <thead>
              <tr>{cells(head!).map((c, j) => <th key={j}>{inline(c, j)}</th>)}</tr>
            </thead>
            <tbody>
              {body.map((r, k) => (
                <tr key={k}>{cells(r).map((c, j) => <td key={j}>{inline(c, j)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
    } else if (line.trim()) out.push(<p key={i}>{inline(line, i)}</p>);
  }
  return <div className="md-view">{out}</div>;
}
