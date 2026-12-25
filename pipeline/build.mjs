#!/usr/bin/env node
// One command for everything between "the script is written" and "the MP4 is checked" — for any AI agent or by hand.
//   node pipeline/build.mjs <p>                    voice → timing → audio → captions → assemble → check (with the still sheet)
//   node pipeline/build.mjs <p> --render           … then render the MP4 and the review sheets from it
//   node pipeline/build.mjs <p> --from audio       start at a step: voice | timing | audio | captions | assemble | check | render
//   node pipeline/build.mjs <p> --quick            check without the browser (lint only, no sheet)
//
// Every step is safe to repeat: unchanged voice lines are reused, frames keep working when timing changes.
// It stops at the first failing step and prints the one command to run again after fixing it.
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, project, die, rel, ownEnv } from './lib/core.mjs';

const args = process.argv.slice(2);
const p = project(args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--from'), 'usage: node pipeline/build.mjs <project> [--render] [--from <step>] [--quick]');
const STEPS = ['voice', 'timing', 'audio', 'captions', 'assemble', 'check', 'render', 'review'];
const from = (() => { const i = args.indexOf('--from'); return i >= 0 ? args[i + 1] : 'voice'; })();
if (!STEPS.includes(from)) die(`--from must be one of: ${STEPS.join(', ')}`);
const wantRender = args.includes('--render') || ['render', 'review'].includes(from);
const steps = STEPS.slice(STEPS.indexOf(from)).filter((s) => wantRender || !['render', 'review'].includes(s));

for (const s of steps) {
  const extra = s === 'check' && args.includes('--quick') ? ['--quick'] : [];
  console.log(`\n━━ ${s} ━━`);
  const r = spawnSync(process.execPath, [path.join(ROOT, 'pipeline', `${s}.mjs`), p.name, ...extra], { stdio: 'inherit', cwd: ROOT, env: ownEnv() });
  if (r.status !== 0) {
    console.log(`\n✗ stopped at "${s}". Fix what it reported above, then run:\n  node pipeline/build.mjs ${p.name} --from ${s === 'render' ? 'assemble --render' : s}${wantRender && s !== 'render' && s !== 'review' ? ' --render' : ''}`);
    process.exit(1);
  }
}
const out = path.join(p.out, 'review');
console.log(wantRender
  ? `\n✓ built and rendered. Look at ${rel(path.join(out, 'hook-sheet.jpg'))} and ${rel(path.join(out, 'final-sheet.jpg'))}, then write publish.md (stage ⑥).`
  : args.includes('--quick')
    ? `\n✓ built (quick — no still sheet). For the sheet: node pipeline/check.mjs ${p.name}`
    : `\n✓ built. Look at ${rel(path.join(out, 'sheet.jpg'))}; when it is right: node pipeline/build.mjs ${p.name} --from render`);
