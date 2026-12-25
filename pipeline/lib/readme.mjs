// Append a row to the project README's "Assets and sources" table — the one place licences and sources are kept.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

/** Text from the internet (a photo's title, its author) as one short, harmless line: no control or invisible characters, no Markdown or HTML. */
export const plainLine = (s, max = 160) => { const t = String(s ?? '').replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/[`<>[\]]/g, '').replace(/\|/g, '/').replace(/\s+/g, ' ').trim(); return t.length > max ? `${t.slice(0, max - 1)}…` : t; };

export function addAssetRow(projectDir, cells) {
  const f = path.join(projectDir, 'README.md');
  const row = `| ${cells.map((c) => plainLine(c, 600)).join(' | ')} |`;
  let s = existsSync(f) ? readFileSync(f, 'utf8') : '';
  if (s.includes(row)) return;
  const head = s.indexOf('## Assets and sources');
  if (head < 0) { s += `\n## Assets and sources\n\n| File | What | Licence | Source |\n|---|---|---|---|\n${row}\n`; writeFileSync(f, s); return; }
  const next = s.indexOf('\n## ', head + 5);
  const section = s.slice(head, next < 0 ? s.length : next);
  const lines = section.split('\n');
  let last = -1;
  lines.forEach((l, i) => { if (l.startsWith('|')) last = i; });
  const same = lines.findIndex((l) => l.startsWith(row.slice(0, row.indexOf(' |', 2) + 2)));      // the same file, replaced: its old row goes
  if (last < 0) lines.push('', '| File | What | Licence | Source |', '|---|---|---|---|', row);
  else if (same >= 0) lines[same] = row;
  else lines.splice(last + 1, 0, row);
  s = s.slice(0, head) + lines.join('\n') + (next < 0 ? '' : s.slice(next));
  writeFileSync(f, s);
}
