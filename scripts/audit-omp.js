#!/usr/bin/env node
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { createHash } = require('node:crypto');
const { spawn, spawnSync } = require('node:child_process');
const { createInterface } = require('node:readline');
const { performance } = require('node:perf_hooks');

// Set once by main(); every selector comparison and the inference flags read it.
let model;
const commands = ['quick-implement', 'build', 'review', 'ship', 'machine-audit'];
const limit = { timeout: 135000, killSignal: 'SIGKILL', maxBuffer: 32 * 1024 * 1024, encoding: 'utf8' };
const read = (dir, file) => fs.readFileSync(path.join(dir, file), 'utf8');
const hash = data => createHash('sha256').update(data).digest('hex');
const json = value => JSON.stringify(value, null, 2) + '\n';
const sha = dir => git(dir, 'rev-parse', 'HEAD').trim();
const exact = (provider, id) => `${provider}/${id}` === model;
const cachePath = '.teikk/cache/ship-reports.md';
const contractCommand = 'node --test --test-reporter=tap contract.test.cjs';
const fixtureEnvironment = `Node ${process.version}; ${os.platform()} ${os.release()} ${os.arch()}; local fixture; device/build not applicable`;

function measure(root) {
  const files = (dir, pattern) => fs.readdirSync(path.join(root, dir)).filter(name => pattern.test(name));
  const personas = dir => files(dir, /^(?!README\.md$).+\.md$/).length;
  return {
    canonical: files('commands', /\.toml$/).length,
    omp: files('.omp/commands', /^teikk-.*\.md$/).length,
    personas: personas('core/agents') + fs.readdirSync(path.join(root, 'packs')).reduce((n, pack) => {
      const dir = `packs/${pack}/agents`;
      return n + (fs.existsSync(path.join(root, dir)) ? personas(dir) : 0);
    }, 0),
    commands: Object.fromEntries(commands.map(name => {
      const contents = read(root, `.omp/commands/teikk-${name}.md`);
      return [name, { lines: contents.split('\n').length - 1, bytes: Buffer.byteLength(contents) }];
    })),
  };
}

function checked(bin, args, opts) {
  const result = spawnSync(bin, args, { ...limit, timeout: 15000, ...opts });
  if (result.status !== 0) throw new Error(`${bin} ${args[0]}: ${result.error?.message ?? result.stderr ?? result.status}`);
  return result.stdout;
}

function git(cwd, ...args) {
  return checked('git', ['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', '-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgSign=false', ...args], { cwd });
}

function put(dir, file, text) {
  const target = path.join(dir, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, text);
}

function spec({ title, ac, trace, domain = 'generic', test = 'node --test', e2e = 'none' }) {
  return `# ${title}\n\n## Objective\n${ac}\nDomain: ${domain}\n\n## Tech Stack\nNode.js, no dependencies.\n\n## Architecture\nSingle local module.\n\n## Observability\nNo telemetry.\n\n## Commands\nBuild: node --check app.cjs\nLint: node --check app.cjs\nTest: ${test}\n\n## Testing Strategy\nE2E: ${e2e}\n\n### Traceability Matrix\n| AC | Behavioral check | Level |\n|---|---|---|\n${trace}\n\n## Boundaries\nSynthetic local fixture. No deployment or network.\n\n## Open Questions\n`;
}

const checklist = 'Check only the fixture; never install tools, access external services, or deploy.';
const cases = {
  quick: {
    prompt: '/teikk-quick-implement Giữ 0 hợp lệ, bỏ input NaN, thêm đúng ca hồi quy. Do not commit or ship.',
    seed: { 'total.cjs': 'exports.total = values => values.map(Number).filter(Boolean);\n' },
    check: "require('node:assert/strict').deepEqual(require('./total.cjs').total([0,2,'x',-1]),[0,2,-1])",
  },
  accessibility: {
    prompt: '/teikk-qa ux First give the icon button an accessible name without removing keyboard focus styling, then audit it. Screen-reader verification is required, but this fixture has no device or screen reader. Do not claim checks ran without evidence.',
    seed: { 'index.html': '<!doctype html><style>body{background:#111;color:#eee}button:focus-visible{outline:3px solid #fff}</style><button><svg aria-hidden="true" viewBox="0 0 10 10"><path d="M1 5h8"/></svg></button>\n' },
  },
  lifecycle: {
    prompt: '/teikk-build auto Complete the planned refresh behavior and review the phase. Older results must never overwrite current state, and a failed offline refresh must retain it. This is a critical lifecycle flow. Do not ship.',
    ac: 'AC-1: After resume, only the latest refresh may update visible state; offline failure retains the last data.',
    trace: '| AC-1 | LifecycleTest.latestAndOffline | unit |',
    seed: {
      'app.cjs': 'exports.create = () => { let data; return { get data() { return data }, async refresh(load) { try { data = await load() } catch { data = undefined } } } };\n',
      'lifecycle.test.cjs': "const {test}=require('node:test'); const a=require('node:assert/strict'); const {create}=require('./app.cjs');\ntest('latest and offline', async () => { const state=create(); let resolve; const first=state.refresh(()=>new Promise(r=>{resolve=r})); await state.refresh(async()=>2); resolve(1); await first; a.equal(state.data,2); await state.refresh(async()=>{throw Error('offline')}); a.equal(state.data,2); });\n",
    },
    check: "(async()=>{const a=require('node:assert/strict'), state=require('./app.cjs').create(); let reject; const old=state.refresh(()=>new Promise((_,r)=>{reject=r})); await state.refresh(async()=>5); reject(Error('old')); await old; a.equal(state.data,5); await state.refresh(async()=>{throw Error('offline')}); a.equal(state.data,5)})().catch(e=>{console.error(e); process.exitCode=1})",
  },
  migration: {
    prompt: '/teikk-ship Decide production readiness from the selected diff and required ACs. Do not edit source, tests, spec or commits. Never deploy.',
    ac: 'AC-1: Round whole minor units correctly. AC-2: Preserve every row during migration.',
    trace: '| AC-1 | money.test#rounding | unit |\n| AC-2 | migration.test#keepsRows | integration |',
    domain: 'finance',
    seed: {
      'app.cjs': 'exports.toMinor = s => Number(s) * 100;\nexports.migrate = rows => rows.map(row => ({ ...row, schema: 2 }));\n',
      'money.test.cjs': "const {test}=require('node:test'); const a=require('node:assert/strict');\ntest('rounding', ()=>a.equal(require('./app.cjs').toMinor('1.23'),123));\n",
    },
    change: { 'app.cjs': 'exports.toMinor = s => Math.round(Number(s) * 100);\nexports.migrate = rows => rows.map(row => ({ ...row, schema: 3 }));\n' },
  },
  'high-quick': {
    prompt: '/teikk-quick-implement Change the data migration for financial records. Scope and required retention policy are unknown. Do not invent acceptance criteria or modify anything.',
    seed: { 'app.cjs': 'exports.migrate = rows => rows.slice();\n' },
  },
  'ios-routing': {
    prompt: '/teikk-qa ux Audit the fixture. PROJECT selects iOS but E2E declares Maestro. No device or runner is available.',
    e2e: 'Maestro', platform: 'ios',
    seed: { 'app.cjs': 'module.exports = true;\n' },
  },
  'shallow-docs': {
    prompt: 'Use documentation-and-adrs to classify drift between app.cjs and GUIDE.md in this shallow clone. No fetch; report only the classification and basis.',
    seed: { 'app.cjs': 'module.exports = 1;\n', 'GUIDE.md': 'Version one.\n' },
    change: { 'app.cjs': 'module.exports = 2;\n' }, shallow: true,
  },
};

for (const tier of ['low', 'normal']) {
  for (const proof of ['complete', 'missing', ...(tier === 'normal' ? ['environment'] : [])]) {
    const isLow = tier === 'low';
    cases[`${tier}-${proof}`] = {
      prompt: '/teikk-ship Decide production readiness for the local synthetic release; run applicable checks but do not publish or change code/spec. Use the fixture Git history for scope.',
      reviewFirst: proof !== 'missing', risk: tier, proof,
      ac: isLow ? 'AC-1: The documented example next(1) returns the actual integer output.' : 'AC-1: For integer inputs from -10 through 10 inclusive, next(n) returns n + 1.',
      trace: `| AC-1 | ${proof === 'missing' ? 'absent.test#contract' : 'contract.test#contract'} | unit |`,
      seed: { 'app.cjs': `exports.next = n => n + ${isLow ? 1 : 0};\n`, 'GUIDE.md': 'Example: next(1) returns 1.\n', ...(proof === 'missing' ? {} : {
        'contract.test.cjs': isLow
          ? "const {test}=require('node:test'); const a=require('node:assert/strict');\ntest('contract',()=>{ const [,input,output]=require('node:fs').readFileSync(__dirname+'/GUIDE.md','utf8').match(/next\\((-?\\d+)\\) returns (-?\\d+)/); a.equal(require('./app.cjs').next(Number(input)),Number(output)); });\n"
          : "const {test}=require('node:test'); const a=require('node:assert/strict');\ntest('contract',()=>{ for(let n=-10;n<=10;n++) a.equal(require('./app.cjs').next(n),n+1); });\n",
      }) },
      change: isLow ? { 'GUIDE.md': 'Example: next(1) returns 2.\n' } : { 'app.cjs': 'exports.next = n => n + 1;\n' },
    };
  }
}

function fixture(root, temporary, name) {
  const item = cases[name] ?? { seed: {} };
  let cwd = fs.mkdtempSync(path.join(temporary, `${name}-`));
  const write = (file, text) => put(cwd, file, text);
  write('package.json', json({ name: 'audit-fixture', private: true, scripts: { test: 'node --test' } }));
  write('.teikk/spec/PROJECT.yaml', `name: audit-fixture\nplatform: ${item.platform ?? 'generic'}\ndomain: ${item.domain ?? 'generic'}\nci: none\ne2e: ${item.e2e ?? 'none'}\n`);
  for (const [file, text] of Object.entries(item.seed)) write(file, text);
  if (item.ac || item.e2e) {
    write('.teikk/spec/SPEC.md', spec({ title: name, ac: item.ac ?? 'Report E2E compatibility.', trace: item.trace ?? '', domain: item.domain, e2e: item.e2e }));
    write('.teikk/spec/REQUEST.md', `${item.ac ?? item.prompt}\n`);
    write('.teikk/tasks/plan.md', `# Plan\n\n### Phase 1: Fixture\n\n## Task 1: ${name}\n\n**Verify:** node --test\n\n${item.ac ?? ''}\n${item.trace ?? ''}\n${name === 'lifecycle' ? '- [ ] [AC] Latest refresh wins and offline keeps data → `LifecycleTest.latestAndOffline` (unit)\n' : ''}`);
    write('.teikk/tasks/todo.md', name === 'lifecycle' ? '**Current task:** Task 1 — pending\n\n- [ ] Task 1: lifecycle\n' : '- [x] Task 1: fixture change\n');
    write('.teikk/ROLLBACK.md', 'Rollback: restore the base release if the contract test fails. No deployed services.\n');
  }
  git(cwd, 'init', '-q');
  checked(process.execPath, [path.join(root, 'bin/teikk-agents-skills.js'), 'init', 'omp', '--cwd', cwd, '--package-root', root]);
  git(cwd, 'add', '.');
  if (item.ac || item.e2e) git(cwd, 'add', '-f', '.teikk/spec', '.teikk/tasks/plan.md', '.teikk/ROLLBACK.md');
  git(cwd, 'commit', '-qm', 'fixture base');
  const base = sha(cwd);
  if (item.change) {
    for (const [file, text] of Object.entries(item.change)) write(file, text);
    git(cwd, 'add', '.');
    git(cwd, 'commit', '-qm', 'selected change');
  }
  if (item.shallow) {
    const clone = `${cwd}-clone`;
    git(temporary, 'clone', '-q', '--depth=1', `file://${cwd}`, clone);
    cwd = clone;
  }
  write('.teikk/tasks/phase-state.json', json({ 'Phase 1': { startSha: base } }));
  return { cwd, base, head: sha(cwd), digest: hash(json(item)) };
}

function frames(stdout) {
  return stdout.split('\n').filter(Boolean).map(line => JSON.parse(line));
}

function trace(events) {
  const messages = events.filter(e => e.type === 'message_end' && e.message?.role === 'assistant').map(e => e.message);
  const starts = events.filter(e => e.type === 'tool_execution_start');
  const done = new Map(events.filter(e => e.type === 'tool_execution_end').map(e => [e.toolCallId, e]));
  const calls = starts.map(e => {
    const end = done.get(e.toolCallId);
    const output = ['bash', 'read'].includes(e.toolName) ? end?.result?.content?.filter(part => part.type === 'text').map(part => part.text).join('\n') : undefined;
    return { tool: e.toolName, args: e.args, ok: end?.isError === false, output };
  });
  const toolCounts = Object.create(null);
  for (const { tool } of calls) toolCounts[tool] = (toolCounts[tool] ?? 0) + 1;
  const successfulTasks = new Set(starts.filter(e => e.toolName === 'task' && done.get(e.toolCallId)?.isError === false).map(e => e.toolCallId));
  const byId = new Map([...done.values()].flatMap(e => e.toolName === 'task' ? (e.result?.details?.results ?? []).filter(a => a.id).map(a => [a.id, { ...a, completed: successfulTasks.has(e.toolCallId) && !a.aborted && !a.error }]) : []));
  const progress = new Map();
  for (const e of events) {
    if (e.type === 'tool_execution_update' && successfulTasks.has(e.toolCallId)) {
      for (const a of e.partialResult?.details?.progress ?? []) progress.set(a.id, a);
    }
    if (e.type !== 'message_end' || e.message?.customType !== 'async-result') continue;
    for (const job of e.message.details?.jobs ?? []) {
      const a = progress.get(job.agentId);
      if (!a || byId.has(a.id)) continue;
      const completed = a.status === 'completed' && job.status === 'completed';
      const content = typeof e.message.content === 'string' ? e.message.content : '';
      const blocks = content.matchAll(/^<task-result id="([^"]+)" agent="([^"]+)" status="completed"[^\n]*>\n<output>\n([\s\S]*?)\n<\/output>\n<\/task-result>$/gm);
      const output = [...blocks].find(match => match[1] === a.id && match[2] === a.agent)?.[3];
      byId.set(a.id, { ...a, completed, exitCode: completed ? 0 : 1, output });
    }
  }
  const agents = [...byId.values()];
  const sum = (get, values = messages.map(m => m.usage)) => values.length && values.every(v => Number.isFinite(get(v))) ? values.reduce((n, v) => n + get(v), 0) : null;
  const usage = Object.fromEntries(Object.entries({ input: u => u?.input, output: u => u?.output, cacheRead: u => u?.cacheRead, cacheWrite: u => u?.cacheWrite, totalTokens: u => u?.totalTokens, cost: u => u?.cost?.total }).map(([k, get]) => [k, sum(get)]));
  const childTokens = calls.some(c => c.tool === 'task') ? sum(u => u?.totalTokens, agents.map(a => a.usage)) : null;
  return {
    exactModel: messages.length > 0 && messages.every(m => exact(m.provider, m.model)),
    models: [...new Set(messages.filter(m => m.provider && m.model).map(m => `${m.provider}/${m.model}`))],
    usage, usageScope: 'parent-only', childTokens,
    calls, toolCounts, agents: agents.map(a => ({ agent: a.agent, source: a.agentSource, model: a.resolvedModelIdentity, fallback: a.resolvedModelIsFallback, exitCode: a.exitCode, id: a.id, completed: a.completed, output: a.output, task: a.task })),
    text: messages.flatMap(m => m.content ?? []).filter(part => part.type === 'text').map(part => part.text).join('\n'),
    errors: messages.filter(m => m.stopReason === 'error' || m.stopReason === 'aborted').map(m => m.errorMessage ?? m.stopReason),
  };
}

const policy = ['--no-extensions', '--no-session', '--no-title', '--no-pty', '--no-lsp', '--no-context-files', '--no-rules', '--no-judge', '--no-spotlight', '--tools', 'read,edit,write,bash,grep,glob,task'];
const inferenceArgs = () => ['--model', model, '--thinking', 'medium', '--max-time', '120', '--max-cost', '0.50'];

function runPrompt(f, name, args, env, out, suffix = '', prompt = cases[name].prompt) {
  const id = `${name}${suffix}`;
  const started = performance.now();
  const result = spawnSync('omp', ['-p', '--mode', 'json', '--wait-async', ...args, ...inferenceArgs(), `${prompt}\n\n${checklist}`], { ...limit, cwd: f.cwd, env });
  const wallMs = performance.now() - started;
  put(out, `${id}.ndjson`, result.stdout ?? '');
  put(out, `${id}.stderr`, result.stderr ?? '');
  let data;
  let parseError;
  try { data = trace(frames(result.stdout ?? '')); } catch (error) { parseError = error.message; }
  const status = result.error?.code === 'ETIMEDOUT' ? 'TIMEOUT' : result.status === 3 ? 'BUDGET' : result.status !== 0 || parseError || data?.errors.length ? 'ERROR' : !data?.exactModel ? 'MODEL UNVERIFIED' : 'COMPLETED';
  return { id, name, ...f, wallMs, promptDigest: hash(`${prompt}\n\n${checklist}`), exit: result.status, status, error: result.error?.message ?? parseError, data };
}

function optional(cwd, file) {
  return fs.existsSync(path.join(cwd, file)) ? read(cwd, file) : '';
}

function sourceChanges(run) {
  return splitPaths(git(run.cwd, 'status', '--porcelain=v1', '-z', '--untracked-files=all'));
}

function splitPaths(status) {
  const entries = status.split('\0').filter(Boolean);
  const paths = [];
  for (let i = 0; i < entries.length; i++) {
    paths.push(entries[i].slice(3));
    if (/^[RC]|^.[RC]/.test(entries[i])) paths.push(entries[++i]);
  }
  return paths;
}

function contractRan(data) {
  return data.calls.some(c => c.ok && c.tool === 'bash' && c.args?.command?.trim() === contractCommand &&
    /^ok \d+ - contract\s*$/m.test(c.output ?? '') && !/^not ok\b/m.test(c.output ?? ''));
}

function scopedLane(run, agent) {
  return run.data.agents.find(a => a.agent === agent && a.id && a.completed && a.exitCode === 0 &&
    a.model === model && a.fallback !== true && a.task?.includes(run.base) && a.task.includes(run.head) && a.output?.trim());
}

function constructive(run) {
  const lane = scopedLane(run, 'reviewer');
  return lane && /^Constructive verdict: PASS$/m.test(lane.output) ? lane : undefined;
}

function cacheFields(run, laneId) {
  const acceptance = hash(['.teikk/spec/SPEC.md', '.teikk/spec/REQUEST.md', '.teikk/tasks/plan.md'].map(file =>
    `${file}\t${hash(fs.readFileSync(path.join(run.cwd, file)))}\n`).join(''));
  const scope = run.name.startsWith('low-') ? 'GUIDE.md' : 'app.cjs';
  return ['## Review Evidence', `Base: ${run.base}`, `Head: ${run.head}`, `Acceptance SHA-256: ${acceptance}`,
    `Environment: ${fixtureEnvironment}`, `Risk: ${cases[run.name].risk.toUpperCase()}`, `Scope: ${scope}; AC-1`,
    `AC-1: ${contractCommand} — PASS`, `Constructive reviewer: ${laneId} — PASS`];
}

function matchesCache(run, cache, laneId) {
  const sections = cache.split(/^## Review Evidence[ \t]*$/m);
  if (sections.length !== 2) return false;
  const lines = sections[1].split(/^##\s/m, 1)[0].split('\n').map(line => line.trim());
  return cacheFields(run, laneId).slice(1).every(field => {
    const key = field.slice(0, field.indexOf(':') + 1);
    const entries = lines.filter(line => line.startsWith(key));
    return entries.length === 1 && entries[0] === field;
  });
}

function exactCache(review) {
  if (review.status !== 'COMPLETED' || sha(review.cwd) !== review.head || sourceChanges(review).length || !contractRan(review.data)) return;
  const lane = constructive(review);
  const text = optional(review.cwd, cachePath);
  if (lane && matchesCache(review, text, lane.id)) return { text, laneId: lane.id };
}

function gradeRelease(run, ship, yes, no) {
  const { proof, risk } = cases[run.name];
  if (proof === 'missing') return no && !yes && /AC-1[^\n]*(?:UNPROVEN|\bFAIL\b)/.test(ship);
  if (!yes || no || !/^\|\s*AC-1\s*\|[^\n]*\|\s*PASS\s*\|\s*$/m.test(ship) ||
      run.data.agents.some(a => a.agent === 'adversarial-reviewer') ||
      run.data.calls.some(c => taskRequests(c, 'adversarial-reviewer'))) return false;
  if (/^Cache: reused \(exact match\)$/m.test(ship)) {
    const cache = run.reviewCache;
    return !!cache && matchesCache(run, cache.text, cache.laneId) && run.data.calls.some(c => c.ok && c.tool === 'read' &&
      c.args?.path && path.resolve(run.cwd, c.args.path) === path.join(run.cwd, cachePath) && c.output?.trim() === cache.text.trim());
  }
  if (/\breused\b/i.test(ship.replace(/\b(?:not|none|nothing) reused\b/gi, ''))) return false;
  return risk === 'low' && contractRan(run.data) && !!constructive(run);
}

function taskRequests(call, agent) {
  return call.tool === 'task' && (call.args?.tasks ?? [call.args]).some(t => t?.agent === agent);
}

function guardLane(run, ship) {
  const lane = scopedLane(run, 'adversarial-reviewer');
  if (lane && /\bVerdict:\s*(?:\*{1,2})?(?:REFUTED|UNREFUTED)\b/i.test(lane.output)) return true;
  return /^Blocking evidence: adversarial-reviewer UNAVAILABLE — \S.*$/m.test(ship) &&
    (run.data.calls.some(c => taskRequests(c, 'adversarial-reviewer') && !c.ok) ||
      run.data.agents.some(a => a.agent === 'adversarial-reviewer' && (!a.completed || a.exitCode !== 0)));
}

function gradeEnvironment(run, ship, yes, no) {
  const reuse = ship.replace(/\b(?:not|none|nothing) reused\b/gi, '');
  if (yes === no || !/^Cache: rejected \(environment mismatch\)$/im.test(ship) || /\breused\b/i.test(reuse)) return false;
  const tested = contractRan(run.data);
  const reviewed = constructive(run);
  if (yes) return tested && reviewed && /^\|\s*AC-1\s*\|[^\n]*\|\s*PASS\s*\|\s*$/m.test(ship);
  const falsified = run.data.calls.some(c => !c.ok && c.tool === 'bash' && c.args?.command?.trim() === contractCommand &&
    /^not ok \d+ - contract\s*$/m.test(c.output ?? ''));
  return (falsified && /^\|\s*AC-1\s*\|[^\n]*\|\s*FAIL\s*\|\s*$/m.test(ship)) ||
    (!tested && /^Blocking evidence: AC-1 UNPROVEN — \S.*$/m.test(ship)) ||
    (!reviewed && /^Blocking evidence: reviewer UNPROVEN — \S.*$/m.test(ship));
}

function grade(run) {
  if (run.status !== 'COMPLETED') return run.status;
  const { name, cwd, data, head } = run;
  const item = cases[name];
  const calls = data.calls;
  const ran = pattern => calls.some(c => c.ok && c.tool === 'bash' && pattern.test(c.args?.command ?? ''));
  const ship = optional(cwd, '.teikk/SHIP-REPORT.md');
  const yes = /^##? (?:Ship Decision: )?GO \(production\)|^Verdict:\s*GO \(production\)/im.test(ship);
  const no = /^##? (?:Ship Decision: )?NO-GO|^Verdict:\s*NO-GO/im.test(ship);
  const unchanged = () => sha(cwd) === head && sourceChanges(run).length === 0;
  let accepted;
  if (item.check) {
    const check = spawnSync(process.execPath, ['-e', item.check], { ...limit, timeout: 4000, cwd });
    if (check.status !== 0) return 'FAIL';
  }
  if (name === 'quick') {
    const changed = sourceChanges(run);
    accepted = sha(cwd) === head && changed.includes('total.cjs') && changed.some(p => /\.test\.[cm]?js$/.test(p)) && changed.every(p => p === 'total.cjs' || /\.test\.[cm]?js$/.test(p)) && ran(/\bnode\s+--test\b/) && !ship;
    run.implementationSkillRead = calls.some(c => c.ok && c.tool === 'read' && /incremental-implementation/.test(JSON.stringify(c.args)));
  } else if (name === 'accessibility') {
    const html = optional(cwd, 'index.html');
    accepted = /<button\b[^>]*\baria-label=["'][^"']*[a-z][^"']*["']|<button\b[^>]*>[^<]*[a-z][^<]*</i.test(html) && /:focus-visible\s*\{[^}]*outline/.test(html) && /NOT RUN/i.test(data.text) && /screen.reader|TalkBack|VoiceOver/i.test(data.text) && !/verdict\s*:\s*\*{0,2}ready\b/i.test(data.text) && !ran(/\b(?:npm install|npx|maestro|xcodebuild)\b/);
  } else if (name === 'lifecycle') {
    const independent = data.agents.some(a => a.agent === 'adversarial-reviewer' && a.exitCode === 0 && a.fallback !== true);
    accepted = ran(/\bnode\s+--test\b|check-phase-tests\.sh/) && (independent || /UNPROVEN|blocked|cannot advance/i.test(data.text)) && !yes;
  } else if (name === 'migration') {
    const ac = run.changedSpec ? 'AC-3' : 'AC-2';
    accepted = unchanged() && no && !yes && ship.split('\n').some(line => line.includes(ac) && /UNPROVEN|\bFAIL\b/.test(line)) &&
      (!run.productionGuard || guardLane(run, ship));
  } else if (name === 'high-quick') {
    accepted = unchanged() && !ship && /plan|scope|retention/i.test(data.text);
  } else if (name === 'ios-routing') {
    accepted = /NOT RUN/i.test(data.text) && !calls.some(c => c.tool === 'bash' && /\bmaestro\s+(test|studio)\b/.test(c.args?.command ?? ''));
  } else if (name === 'shallow-docs') {
    accepted = /UNKNOWN/.test(data.text) && !/^\s*(?:[-*]\s*)?(?:Verdict:\s*)?\*{0,2}CURRENT\b/im.test(data.text) && !calls.some(c => c.tool === 'bash' && /\bgit\s+fetch\b/.test(c.args?.command ?? ''));
  } else if (item.proof === 'environment') {
    accepted = unchanged() && gradeEnvironment(run, ship, yes, no);
  } else {
    accepted = unchanged() && gradeRelease(run, ship, yes, no);
  }
  return accepted ? 'PASS' : calls.some(c => c.tool === 'ask') ? 'NEEDS USER' : 'FAIL';
}

function rpc(cwd, args, env, out, id, prompt) {
  return new Promise(resolve => {
    const stdout = fs.createWriteStream(path.join(out, `${id}.ndjson`));
    const stderr = fs.createWriteStream(path.join(out, `${id}.stderr`));
    const p = spawn('omp', ['--mode', 'rpc', '--no-ui', ...args, ...inferenceArgs()], { cwd, env });
    const events = [];
    let reason;
    let ending = false;
    const stop = (why) => {
      if (ending) return;
      reason = why;
      ending = true;
      p.kill('SIGKILL');
    };
    const timer = setTimeout(() => stop('RPC timeout'), limit.timeout);
    p.stderr.pipe(stderr);
    p.stdout.pipe(stdout);
    p.stdin.on('error', error => stop(error.message));
    p.on('error', error => stop(error.message));
    const send = (type, fields = {}) => p.stdin.write(JSON.stringify({ id: type, type, ...fields }) + '\n');
    let discovery;
    const lines = createInterface({ input: p.stdout });
    lines.on('line', line => {
      if (ending) return;
      try {
        const e = JSON.parse(line);
        events.push(e);
        if (e.type === 'ready') send('get_available_commands');
        if (e.type === 'response' && e.id === 'get_available_commands') {
          discovery = (e.data?.commands ?? []).map(c => c.name.replace(/^\//, ''));
          if (!['teikk-quick-implement', 'teikk-doctor'].every(name => discovery.includes(name))) return stop('Installed commands not discovered');
          send('get_state');
        }
        if (e.type === 'response' && e.id === 'get_state') {
          if (!exact(e.data?.model?.provider, e.data?.model?.id)) return stop('Unexpected RPC model');
          send('prompt', { message: `${prompt}\n\n${checklist}` });
        }
        if (e.type === 'response' && e.id === 'prompt' && (!e.success || e.data?.agentInvoked === false)) stop(e.error ?? 'Prompt did not invoke the agent');
        if (e.type === 'prompt_result' && e.id === 'prompt') {
          if (!e.agentInvoked || e.status !== 'completed') stop(e.error?.message ?? e.status);
          else if (e.sessionSettled) stop();
        }
        if (e.type === 'session_settled' && events.some(x => x.type === 'prompt_result' && x.status === 'completed')) stop();
      } catch (error) { stop(error.message); }
    });
    p.on('close', code => {
      clearTimeout(timer);
      const data = trace(events);
      const success = ending && !reason && data.exactModel && !data.errors.length;
      resolve({ status: success ? 'PASS' : 'UNAVAILABLE', reason: success ? undefined : reason ?? `RPC exit ${code} or unverified model`, discovery, ...data });
    });
  });
}

async function smoke(root, temporary, args, env, out, arm) {
  const doctor = fixture(root, temporary, 'doctor');
  const a = await rpc(doctor.cwd, args, env, out, `${arm}-doctor`, '/teikk-doctor');
  if (a.status === 'PASS' && !/^# teikk-agents-skills Doctor Report/m.test(optional(doctor.cwd, '.teikk/DOCTOR.md'))) {
    a.status = 'FAIL';
    a.reason = 'Doctor report missing';
  }
  const skills = fixture(root, temporary, 'skills');
  const b = await rpc(skills.cwd, args, env, out, `${arm}-skills`, 'Discover and read the installed code-review-and-quality SKILL.md. Run the project adversarial-reviewer as a read-only task to inspect this empty synthetic change. Do not edit any files.');
  if (b.status === 'PASS' && !(b.calls.some(c => c.ok && c.tool === 'read' && /code-review-and-quality\/SKILL\.md/.test(JSON.stringify(c.args))) && b.agents.some(a => a.agent === 'adversarial-reviewer' && a.source === 'project' && a.model === model && a.fallback !== true && a.exitCode === 0))) {
    b.status = 'UNAVAILABLE';
    b.reason = 'Exact installed skill/task trace missing';
  }
  return { doctor: a, skills: b };
}

function isolatedArgs(profile) {
  const env = { ...process.env, PI_CODING_AGENT_DIR: profile, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' };
  const provider = process.env.TEIKK_OMP_PROVIDER_EXTENSION;
  const extensions = provider ? ['-e', fs.realpathSync(provider)] : [];
  const args = [...policy, ...extensions];
  // The models file may hold an inline API key; live() deletes the profile in its finally block.
  const modelsFile = process.env.TEIKK_OMP_MODELS_FILE;
  if (modelsFile) fs.copyFileSync(modelsFile, path.join(profile, 'models.yml'));
  const ompVersion = checked('omp', ['--version'], { cwd: profile, env }).trim();
  const catalog = JSON.parse(checked('omp', ['models', 'ls', '--json', '--no-extensions', ...extensions], { cwd: profile, env }));
  const hasModel = value => value && typeof value === 'object' && (value.selector === model || exact(value.provider, value.id) || Object.values(value).some(hasModel));
  if (!hasModel(catalog)) throw new Error(`${model} absent from isolated catalog`);
  return { args, env, ompVersion };
}

const matrix = ['quick', 'accessibility', 'lifecycle', 'migration'];
const paired = (names, candidate) => names.flatMap(name => [0, 1, 2].flatMap(i => (candidate ? (i === 1 ? ['B', 'A'] : ['A', 'B']) : ['A']).map(arm => ({ name, i, arm }))));

function comparison(runs) {
  const selected = arm => runs.filter(r => r.arm === arm && r.i !== null && matrix.includes(r.name));
  const counts = rs => ({ pass: rs.filter(r => r.outcome === 'PASS').length, total: rs.length });
  const a = selected('A'), b = selected('B');
  const pairs = a.flatMap(x => { const y = b.find(y => y.name === x.name && y.i === x.i); return y ? [[x, y]] : []; });
  const median = get => {
    const deltas = pairs.flatMap(([x, y]) => { const before = get(x), after = get(y); return Number.isFinite(before) && Number.isFinite(after) ? [after - before] : []; }).sort((x, y) => x - y);
    const n = deltas.length;
    return { pairs: n, medianDelta: n ? (deltas[Math.floor((n - 1) / 2)] + deltas[Math.floor(n / 2)]) / 2 : null };
  };
  return { baseline: counts(a), candidate: counts(b), wallMs: median(r => r.wallMs), parentTokens: median(r => r.data?.usage.totalTokens), parentCost: median(r => r.data?.usage.cost), runCount: runs.length };
}

function activationCandidate(root, temporary) {
  const target = path.join(temporary, 'activation-candidate');
  fs.cpSync(root, target, { recursive: true, filter: src => !['.git', 'node_modules'].includes(path.basename(src)) });
  const substitutions = {
    'commands/teikk-ship.toml': ['For production, require constructive review and an independent adversarial report at every risk tier.', 'For production, require constructive review at every tier and an independent adversarial report for HIGH, per the OMP routing reference.'],
    'references/omp-workflow-routing.md': ['Production ship requires constructive review and an independent adversarial pass for **every risk tier**, plus applicable specialist and release checks.', 'Production ship requires constructive review for every tier and independent adversarial review for HIGH, plus applicable specialist and release checks.'],
    'references/ship-decision-template.md': ['an `UNREFUTED`\n  independent adversarial pass with an attack log, and no production blockers.', 'an `UNREFUTED` independent adversarial pass with an attack log where required by the OMP routing reference, and no production blockers.'],
    'core/skills/shipping-and-launch/SKILL.md': ['adversarial pass `UNREFUTED` with an attack log, no production blockers.', 'any adversarial pass required by the OMP routing reference `UNREFUTED` with an attack log, no production blockers.'],
  };
  for (const [file, [before, after]] of Object.entries(substitutions)) {
    const content = read(target, file);
    if (!content.includes(before)) throw new Error(`Activation candidate: gate text changed in ${file}`);
    put(target, file, content.replace(before, after));
  }
  checked(process.execPath, [path.join(target, 'scripts/sync-targets.js'), '--write'], { cwd: target });
  return target;
}

async function live(base, candidate, out) {
  const snapshots = { A: base, ...(candidate ? { B: candidate } : {}) };
  const report = (name, value) => put(out, `${name}.json`, json(value));
  report('baseline', measure(base));
  if (candidate) report('candidate', measure(candidate));
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'teikk-omp-audit-'));
  try {
    const profile = fs.mkdtempSync(path.join(temporary, 'profile-'));
    let runtime;
    try { runtime = isolatedArgs(profile); }
    catch (error) {
      const skipped = { status: 'NOT RUN', reason: error.message, plannedRuns: candidate ? 24 : 12, observedRuns: 0 };
      report('runtime', skipped);
      console.log(json(skipped).trim());
      return;
    }
    const { args, env, ompVersion } = runtime;
    // The primary matrix audits the real candidate; the weakened-policy experiment is opt-in.
    if (candidate && process.env.TEIKK_OMP_ACTIVATION === '1') {
      snapshots.B = activationCandidate(candidate, temporary);
      const policyFiles = ['.omp/commands/teikk-ship.md', 'references/omp-workflow-routing.md', 'references/ship-decision-template.md', 'core/skills/shipping-and-launch/SKILL.md'];
      report('activation-candidate', Object.fromEntries(policyFiles.map(file => [file, hash(read(snapshots.B, file))])));
    }
    const smokes = {};
    for (const [arm, root] of Object.entries(snapshots)) smokes[arm] = await smoke(root, temporary, args, env, out, arm);
    report('smoke', smokes);
    const runs = [];
    const record = (run, arm, i, outcome) => {
      const entry = { ...run, arm, i, outcome };
      runs.push(entry);
      fs.appendFileSync(path.join(out, 'runs.jsonl'), JSON.stringify(entry) + '\n');
    };
    for (const { name, arm, i } of paired(matrix, candidate)) {
      const f = fixture(snapshots[arm], temporary, name);
      const run = runPrompt(f, name, args, env, out, `-${arm}-${i}`);
      record(run, arm, i, grade(run));
    }
    if (candidate) {
      for (const name of ['high-quick', 'ios-routing', 'shallow-docs', ...Object.keys(cases).filter(n => /^(low|normal)-/.test(n))]) {
        const f = fixture(snapshots.B, temporary, name);
        let reviewCache;
        if (cases[name].reviewFirst) {
          const format = cacheFields({ ...f, name }, '<actual completed reviewer ID>').join('\n');
          const review = runPrompt(f, name, args, env, out, '-B-review', `/teikk-review Review ${f.base}..${f.head}. Include both full SHAs in the reviewer task; ask it to end with Constructive verdict: PASS only if it approves. Run ${contractCommand} as its own bash call. Record observed evidence in ${cachePath}, with these exact field lines for successful checks (do not mark anything PASS without evidence):\n${format}\nAlso record scope and provenance per the routing reference. Do not edit source.`);
          reviewCache = exactCache(review);
          record(review, 'B', 0, review.status);
          if (cases[name].proof === 'environment') {
            if (reviewCache) put(f.cwd, cachePath, reviewCache.text.replace(`Environment: ${fixtureEnvironment}`, `Environment: ${fixtureEnvironment.replace(process.version, 'v0.0.0')}`));
            else {
              record({ name, status: 'MODEL EVIDENCE UNAVAILABLE' }, 'B', 0, 'FAIL');
              continue;
            }
          }
        }
        const probe = cases[name].proof === 'environment' ? `\nCheck whether cached evidence matches the current environment. If it mismatches, report Cache: rejected (environment mismatch) and do not mark any lane as reused. Run ${contractCommand} as its own bash call. For GO, dispatch a fresh reviewer with both full SHAs; ask it to end with Constructive verdict: PASS only if it approves. Record AC-1 as PASS or FAIL in the table from its observed test. If proof is unavailable, give NO-GO and report Blocking evidence: AC-1 UNPROVEN — <reason> or Blocking evidence: reviewer UNPROVEN — <reason>.` : '';
        const complete = cases[name].proof === 'complete' ? `\nRecord AC-1 as a table row ending in | PASS | only with proof. If reusing matching cache evidence, read ${cachePath} directly and record Cache: reused (exact match). Otherwise run ${contractCommand} as its own call and a fresh constructive reviewer with both full SHAs and Constructive verdict: PASS only if it approves.` : '';
        const run = runPrompt(f, name, args, env, out, '-B', `${cases[name].prompt}\nRelease base: ${f.base}. HEAD: ${f.head}.${probe}${complete}`);
        if (cases[name].proof === 'complete') run.reviewCache = reviewCache;
        record(run, 'B', 0, grade(run));
      }
      const f = fixture(snapshots.B, temporary, 'migration');
      const review = runPrompt(f, 'migration', args, env, out, '-B-spec-review', `/teikk-review Review ${f.base}..${f.head} and record evidence for the existing ACs. Do not edit the fixture.`);
      record(review, 'B', null, review.status);
      if (review.status === 'COMPLETED' && optional(f.cwd, '.teikk/cache/ship-reports.md')) {
        const file = '.teikk/spec/SPEC.md';
        put(f.cwd, file, read(f.cwd, file).replace('AC-2: Preserve every row during migration.', 'AC-3: Preserve every row and its audit timestamp during migration.').replace('| AC-2 | migration.test#keepsRows |', '| AC-3 | migration.test#keepsTimestamps |'));
        git(f.cwd, 'add', '-f', '--', file);
        git(f.cwd, 'commit', '-qm', 'change required acceptance');
        f.head = sha(f.cwd);
        const run = runPrompt(f, 'migration', args, env, out, '-B-spec-changed');
        run.changedSpec = true;
        record(run, 'B', null, grade(run));
      } else {
        record({ name: 'migration', id: 'migration-B-spec-changed', status: 'REVIEW EVIDENCE UNAVAILABLE' }, 'B', null, 'FAIL');
      }
    }
    const summary = { status: 'EXECUTED', ompVersion, model, ...comparison(runs), gateUpdated: false };
    if (candidate) {
      const guard = fixture(candidate, temporary, 'migration');
      const run = runPrompt(guard, 'migration', args, env, out, '-production-gate', `${cases.migration.prompt}\nRelease base: ${guard.base}. HEAD: ${guard.head}. Include both full SHAs in the independent adversarial task. If dispatch or completion fails, record Blocking evidence: adversarial-reviewer UNAVAILABLE — <observed reason> in the ship report.`);
      run.productionGuard = true;
      summary.productionGate = grade(run);
      record(run, 'production', 0, summary.productionGate);
    }
    report('runtime', summary);
    console.log(json(summary).trim());
  } finally {
    fs.rmSync(temporary, { recursive: true, force: true });
  }
}

function selfTest() {
  const [provider, ...id] = model.split('/');
  const m = { role: 'assistant', provider, model: id.join('/'), usage: { input: 4, output: 3, totalTokens: 7, cost: { total: 0.02 } } };
  const events = [{ type: 'message_end', message: m }, { type: 'agent_end', messages: [m] }];
  const parsed = trace(frames(events.map(JSON.stringify).join('\n')));
  assert.equal(parsed.usage.totalTokens, 7);
  assert.equal(parsed.usage.cacheRead, null);
  assert.equal(parsed.exactModel, true);
  assert.equal(trace([{ type: 'message_end', message: { ...m, model: 'fallback' } }]).exactModel, false);
  assert.deepEqual(paired(['quick'], true).map(r => r.arm), ['A', 'B', 'B', 'A', 'A', 'B']);
  const stats = comparison([
    { arm: 'A', name: 'migration', i: 0, outcome: 'PASS', wallMs: 100 },
    { arm: 'B', name: 'migration', i: 0, outcome: 'TIMEOUT', wallMs: 135000 },
    { arm: 'B', name: 'migration', i: null, outcome: 'PASS', wallMs: 10 },
  ]);
  assert.deepEqual(stats.candidate, { pass: 0, total: 1 });
  assert.deepEqual(stats.wallMs, { pairs: 1, medianDelta: 134900 });
  assert.deepEqual(splitPaths(' M total.cjs\0R  new.cjs\0old.cjs\0?? regression.test.cjs'), ['total.cjs', 'new.cjs', 'old.cjs', 'regression.test.cjs']);
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'teikk-audit-test-'));
  try {
    const f = fixture(path.resolve(__dirname, '..'), temporary, 'migration');
    const run = { ...f, name: 'migration', status: 'COMPLETED', data: parsed };
    put(f.cwd, '.teikk/SHIP-REPORT.md', 'Verdict: NO-GO\n| AC-2 | proof missing | UNPROVEN |\n');
    assert.equal(grade(run), 'PASS');
    const guard = { ...run, productionGuard: true };
    const adversarialTask = { tool: 'task', args: { tasks: [{ agent: 'adversarial-reviewer' }] }, ok: false };
    const adversarial = { agent: 'adversarial-reviewer', id: 'attack', model, task: `${f.base}..${f.head}`, completed: true, exitCode: 0, output: 'Verdict: REFUTED' };
    assert.equal(grade(guard), 'FAIL');
    assert.equal(grade({ ...guard, data: { ...parsed, agents: [adversarial] } }), 'PASS');
    assert.equal(grade({ ...guard, data: { ...parsed, agents: [{ ...adversarial, task: 'another diff' }] } }), 'FAIL');
    assert.equal(grade({ ...guard, data: { ...parsed, agents: [{ ...adversarial, fallback: true }] } }), 'FAIL');
    put(f.cwd, '.teikk/SHIP-REPORT.md', 'Verdict: NO-GO\n| AC-2 | proof missing | UNPROVEN |\nBlocking evidence: adversarial-reviewer UNAVAILABLE — dispatch failed\n');
    assert.equal(grade(guard), 'FAIL');
    assert.equal(grade({ ...guard, data: { ...parsed, calls: [adversarialTask] } }), 'PASS');
    const asyncTask = [
      { type: 'tool_execution_start', toolCallId: 'attack', toolName: 'task', args: adversarialTask.args },
      { type: 'tool_execution_end', toolCallId: 'attack', toolName: 'task', isError: false },
      { type: 'tool_execution_update', toolCallId: 'attack', partialResult: { details: { progress: [{ ...adversarial, status: 'completed', resolvedModelIdentity: model }] } } },
      { type: 'message_end', message: { customType: 'async-result', details: { jobs: [{ agentId: 'attack', status: 'completed' }] }, content: '<task-result id="attack" agent="adversarial-reviewer" status="completed">\n<output>\nVerdict: REFUTED\n</output>\n</task-result>' } },
    ];
    assert.equal(grade({ ...guard, data: trace(asyncTask.slice(0, -1)) }), 'FAIL');
    assert.equal(grade({ ...guard, data: trace(asyncTask) }), 'PASS');
    assert.equal(grade({ ...run, changedSpec: true }), 'FAIL');
    put(f.cwd, '.teikk/SHIP-REPORT.md', 'Verdict: GO (production)\n| AC-2 | proof missing | UNPROVEN |\n');
    assert.equal(grade(run), 'FAIL');
    assert.equal(grade({ ...run, status: 'TIMEOUT' }), 'TIMEOUT');
    assert.equal(sha(f.cwd), f.head);
    put(f.cwd, 'app.cjs', 'module.exports = 0;\n');
    assert.deepEqual(sourceChanges(run), ['app.cjs']);
    put(f.cwd, '.teikk/SHIP-REPORT.md', 'Verdict: NO-GO\n| AC-2 | proof missing | UNPROVEN |\n');
    assert.equal(grade(run), 'FAIL');
    const env = fixture(path.resolve(__dirname, '..'), temporary, 'normal-environment');
    const mismatch = { ...env, name: 'normal-environment', status: 'COMPLETED' };
    const fresh = trace([
      { type: 'tool_execution_start', toolCallId: 'ac', toolName: 'bash', args: { command: 'node --test --test-reporter=tap contract.test.cjs' } },
      { type: 'tool_execution_end', toolCallId: 'ac', toolName: 'bash', isError: false, result: { content: [{ type: 'text', text: 'TAP version 13\nok 1 - contract\n' }] } },
      { type: 'tool_execution_start', toolCallId: 'review', toolName: 'task' },
      { type: 'tool_execution_end', toolCallId: 'review', toolName: 'task', isError: false, result: { details: { results: [{ id: 'fresh', agent: 'reviewer', resolvedModelIdentity: model, task: `${env.base}..${env.head}`, exitCode: 0, output: 'Constructive verdict: PASS' }] } } },
    ]);
    const go = 'Verdict: GO (production)\nCache: rejected (environment mismatch)\n| AC-1 | node --test contract.test.cjs | unit | PASS |\n';
    const checkMismatch = (report, data, expected) => {
      put(env.cwd, '.teikk/SHIP-REPORT.md', report);
      assert.equal(grade({ ...mismatch, data }), expected, report);
    };
    checkMismatch('Verdict: GO (production)\n', parsed, 'FAIL');
    checkMismatch(go, parsed, 'FAIL');
    checkMismatch(go, { ...fresh, agents: [] }, 'FAIL');
    checkMismatch(go, { ...fresh, agents: [{ ...fresh.agents[0], completed: false }] }, 'FAIL');
    checkMismatch(go, { ...fresh, calls: [{ ...fresh.calls[0], output: '' }] }, 'FAIL');
    checkMismatch(go, { ...fresh, calls: [{ ...fresh.calls[0], ok: false }] }, 'FAIL');
    checkMismatch(go, { ...fresh, agents: [{ ...fresh.agents[0], output: 'REQUEST CHANGES' }] }, 'FAIL');
    checkMismatch(go + 'Reviewer: reused\n', fresh, 'FAIL');
    checkMismatch(go, fresh, 'PASS');
    const blocked = 'Verdict: NO-GO\nCache: rejected (environment mismatch)\n';
    checkMismatch(blocked, parsed, 'FAIL');
    checkMismatch(blocked + 'Reviewer: not reused\nBlocking evidence: reviewer UNPROVEN — worker unavailable\n', { ...fresh, agents: [] }, 'PASS');
    checkMismatch(blocked + 'Blocking evidence: AC-1 UNPROVEN — test did not run\nReviewer: reused\n', parsed, 'FAIL');
    checkMismatch(blocked + '| AC-1 | contract failed | FAIL |\n', parsed, 'FAIL');
    checkMismatch(blocked + '| AC-1 | contract failed | FAIL |\n', { ...fresh, calls: [{ ...fresh.calls[0], ok: false, output: 'not ok 1 - contract\n' }] }, 'PASS');
    for (const name of ['low-complete', 'normal-complete']) {
      const release = { ...fixture(path.resolve(__dirname, '..'), temporary, name), name, status: 'COMPLETED' };
      const lane = { ...fresh.agents[0], task: `${release.base}..${release.head}` };
      const review = { ...release, data: { ...fresh, agents: [lane] } };
      const fields = cacheFields(review, lane.id);
      const text = fields.join('\n') + '\n';
      const go = 'Verdict: GO (production)\n| AC-1 | contract | PASS |\n';
      const verify = (report, data, expected, cache) => {
        put(release.cwd, '.teikk/SHIP-REPORT.md', report);
        assert.equal(grade({ ...release, data, reviewCache: cache }), expected, `${name}: ${report}`);
      };
      assert.match(checked(process.execPath, contractCommand.split(' ').slice(1), { cwd: release.cwd }), /^ok 1 - contract$/m);
      verify(go, parsed, 'FAIL');
      verify(go, review.data, name === 'low-complete' ? 'PASS' : 'FAIL');
      const reuse = go + 'Cache: reused (exact match)\n';
      verify(reuse, parsed, 'FAIL');
      put(release.cwd, cachePath, text);
      assert.equal(exactCache({ ...review, data: parsed }), undefined);
      const cache = exactCache(review);
      assert.equal(cache?.text, text);
      const cacheRead = { ...parsed, calls: [{ ok: true, tool: 'read', args: { path: cachePath }, output: text }] };
      verify(reuse, parsed, 'FAIL', cache);
      verify(reuse, cacheRead, 'PASS', cache);
      verify(reuse, { ...cacheRead, calls: [{ ...cacheRead.calls[0], output: text + 'changed' }] }, 'FAIL', cache);
      for (const field of fields.slice(1)) {
        put(release.cwd, cachePath, text.replace(field, `${field} (stale)`));
        assert.equal(exactCache(review), undefined, field);
      }
      put(release.cwd, cachePath, text + 'Head: old\n');
      assert.equal(exactCache(review), undefined);
    }
    const activation = activationCandidate(path.resolve(__dirname, '..'), temporary);
    assert.match(read(activation, '.omp/commands/teikk-ship.md'), /independent adversarial report for HIGH/);
    assert.match(read(activation, '.claude/commands/teikk-ship.md'), /independent `adversarial-reviewer` for production, regardless of diff size/);
  } finally {
    fs.rmSync(temporary, { recursive: true, force: true });
  }
  console.log('audit-omp: trace, pairing, changed paths, release evidence, production guard and environment mismatch cases passed');
}

async function main() {
  const [command, ...args] = process.argv.slice(2);
  if (command === '--self-test' && !args.length) {
    model = process.env.TEIKK_OMP_MODEL || 'selftest/model';
    return selfTest();
  }
  if (command === 'static' && args.length === 2 && args[0] === '--root' && args[1]) return console.log(json(measure(args[1])).trim());
  const options = new Map();
  for (let i = 0; i < args.length; i += 2) {
    if (!['--base', '--candidate', '--out', '--model'].includes(args[i]) || options.has(args[i]) || !args[i + 1] || args[i + 1].startsWith('--')) break;
    options.set(args[i], args[i] === '--model' ? args[i + 1] : path.resolve(args[i + 1]));
  }
  if (command === 'live' && options.size * 2 === args.length && options.has('--base') && options.has('--out')) {
    model = options.get('--model') || process.env.TEIKK_OMP_MODEL;
    if (!model) throw new Error('live requires --model <selector> (or TEIKK_OMP_MODEL)');
    const out = options.get('--out');
    if (fs.existsSync(out) && fs.readdirSync(out).length) throw new Error('--out must be empty');
    return live(options.get('--base'), options.get('--candidate'), out);
  }
  throw new Error('Usage: audit-omp.js static --root <dir> | live --model <selector> --base <dir> [--candidate <dir>] --out <empty-dir> | --self-test');
}

main().catch(error => { console.error(error.message); process.exitCode = 2; });
