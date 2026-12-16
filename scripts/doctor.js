#!/usr/bin/env node
'use strict';

// Deterministic project health check behind `/teikk-doctor`.
// Standalone (node built-ins only) so it runs once copied into a project's scripts/.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const PASS = '✓';
const FAIL = '✗';
const WARN = '⚠';
const SKIP = 'skip';

const root = process.env.REPO_ROOT || process.cwd();
const rel = (...p) => path.join(root, ...p);
const read = (p) => (fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null);
const firstExisting = (...paths) => paths.map((p) => rel(p)).find((p) => fs.existsSync(p)) || null;

/** Body of the `## <name>` section, or null when the heading is absent. */
function section(text, name) {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((l) => new RegExp(`^##\\s+${name}\\b`, 'i').test(l));
  if (start === -1) return null;
  const end = lines.findIndex((l, i) => i > start && /^##\s/.test(l));
  return lines.slice(start + 1, end === -1 ? undefined : end).join('\n');
}

/** Value of `Label:` in `text`, stripped of backticks; null when absent. */
function labelValue(text, label) {
  const m = text.match(new RegExp(`^[ \\t]*${label}:[ \\t]*(.*)$`, 'm'));
  return m ? m[1].trim().replace(/^`\s*/, '').replace(/\s*`$/, '') : null;
}

function onPath(bin) {
  return (process.env.PATH || '').split(path.delimiter).some((d) => d && fs.existsSync(path.join(d, bin)));
}

const results = [];
const add = (id, name, status, details, action) => results.push({ id, name, status, details, action });

// 1. Gitignore
{
  const text = read(rel('.gitignore')) || '';
  const begin = text.indexOf('# BEGIN teikk-agents-skills');
  const end = begin === -1 ? -1 : text.indexOf('# END teikk-agents-skills', begin);
  const block = end === -1 ? '' : text.slice(begin, end);
  const ok = /^\.teikk\/\s*$/m.test(block);
  add('1', 'Gitignore managed block', ok ? PASS : FAIL, ok ? '`.teikk/` listed in managed block' : 'managed block missing or `.teikk/` not listed',
    ok ? '' : 'run `npx teikk-agents-skills update` to repair the gitignore');
}

// 2. Manifest
{
  const text = read(rel('.teikk-agents-skills.json'));
  let version = null;
  try { version = text && JSON.parse(text).version; } catch { /* malformed */ }
  add('2', 'Manifest present', version ? PASS : FAIL, version ? `version ${version}` : text === null ? 'missing' : 'malformed or no version',
    version ? '' : 'run `npx teikk-agents-skills update` or `npm install teikk-agents-skills`');
}

// 3. SPEC
const specPath = firstExisting('.teikk/spec/SPEC.md', '.teikk/SPEC.md');
const spec = specPath ? read(specPath) : null;
{
  if (!spec) {
    add('3', 'SPEC.md present and complete', FAIL, 'no SPEC.md at .teikk/spec/ or .teikk/', 'run `/teikk-spec`');
  } else {
    const required = ['Objective', 'Tech Stack', 'Architecture', 'Observability', 'Commands', 'Testing Strategy', 'Boundaries'];
    const missing = required.filter((s) => section(spec, s) === null);
    if (!/Traceability Matrix/i.test(spec)) missing.push('Traceability Matrix');
    const legacy = specPath === rel('.teikk/SPEC.md');
    const problems = [...(missing.length ? [`missing: ${missing.join(', ')}`] : []), ...(legacy ? ['legacy path .teikk/SPEC.md'] : [])];
    add('3', 'SPEC.md present and complete', problems.length ? WARN : PASS,
      problems.length ? problems.join('; ') : 'all seven required sections found',
      problems.length ? 'complete the spec; re-run `/teikk-spec` to migrate legacy layouts to `.teikk/spec/`' : '');
  }
}

// 4. PROJECT.yaml
const projectPath = firstExisting('.teikk/spec/PROJECT.yaml', '.teikk/PROJECT.yaml');
const project = projectPath ? read(projectPath) : null;
let platform = null;
{
  if (!project) {
    add('4', 'PROJECT.yaml + platform pack', FAIL, 'PROJECT.yaml missing', 'run `/teikk-spec`');
  } else {
    const allowedKeys = ['name', 'platform', 'domain', 'ci', 'e2e', 'budgets', 'logging', 'model_tiers'];
    const topKeys = [...project.matchAll(/^([A-Za-z_][\w-]*):/gm)].map((m) => m[1]);
    const unknown = topKeys.filter((k) => !allowedKeys.includes(k));
    platform = (project.match(/^platform:\s*(.+?)\s*$/m) || [])[1]?.replace(/^['"]|['"]$/g, '') ?? null;
    const platforms = ['android', 'ios', 'flutter', 'generic'];
    let status = PASS;
    const details = [];
    let action = '';
    if (unknown.length) {
      status = FAIL;
      details.push(`unsupported keys: ${unknown.join(', ')}${unknown.includes('platforms') ? ' (use scalar `platform:`)' : ''}`);
    }
    if (!platform || !platforms.includes(platform)) {
      status = FAIL;
      details.push(`platform must be one of ${platforms.join('|')}`);
    }
    if (status === PASS && platform !== 'generic') {
      const prefix = { android: 'android-', ios: 'swift-', flutter: 'flutter-' }[platform];
      const dirs = ['.omp', '.claude', '.opencode', '.agents', '.cursor', '.gemini']
        .map((d) => rel(d, 'skills')).filter((d) => fs.existsSync(d));
      if (!dirs.length) {
        status = WARN;
        details.push('pack cannot be checked: no tool skills/ directory installed');
      } else if (!dirs.some((d) => fs.readdirSync(d).some((n) => n.startsWith(prefix)))) {
        status = FAIL;
        details.push(`${platform} pack absent from skills/`);
        action = 'run `npx teikk-agents-skills update <target>`';
      } else if (!/^\s+library:\s*\S/m.test(project)) {
        status = WARN;
        details.push('`logging.library` not set');
      }
    } else if (status === PASS) {
      details.push('generic project');
    }
    if (status === PASS && !details.length) details.push(`platform ${platform}`);
    add('4', 'PROJECT.yaml + platform pack', status, details.join('; '), status === PASS ? '' : action || 'fix PROJECT.yaml to the flat scalar schema');
  }
}

// 4a. Commands contract
if (spec) {
  // Same scoping as scripts/check-phase-*.sh: `## Commands` only, whole file for legacy specs.
  const body = section(spec, 'Commands') ?? spec;
  const problems = [];
  for (const label of ['Build', 'Lint', 'Test']) {
    const v = labelValue(body, label);
    if (!v) problems.push(`${label}: not declared`);
    else if (label === 'Build' && /^N\/A(?!\s+—\s*\S)/.test(v)) problems.push('Build: N/A needs `— <reason>`');
  }
  const typecheck = labelValue(body, 'Typecheck');
  if (typecheck !== null && !typecheck) problems.push('Typecheck: declared but empty');
  add('4a', 'Commands contract', problems.length ? FAIL : PASS, problems.length ? problems.join('; ') : 'Build/Lint/Test declared (not proof they ran)',
    problems.length ? 'fix the SPEC `## Commands` section; set up missing checks in Foundation' : '');
}

// 5. Open Questions
if (spec) {
  const body = section(spec, 'Open Questions');
  const open = (body || '').split(/\r?\n/).filter((l) => /^\s*- \[ \]/.test(l));
  add('5', 'Open Questions resolved', open.length ? WARN : PASS, open.length ? `${open.length} unresolved: ${open.map((l) => l.trim()).join(' | ')}` : 'none unresolved',
    open.length ? 'resolve them; they block `/teikk-planning`' : '');
} else {
  add('5', 'Open Questions resolved', SKIP, 'no SPEC.md', '');
}

// 6. Decisions log
{
  const ok = fs.existsSync(rel('.teikk/DECISIONS.md'));
  add('6', 'Decisions log present', ok ? PASS : WARN, ok ? 'present' : 'absent (created on first significant decision)', '');
}

// 7. Android MCP
{
  if (platform !== 'android') {
    add('7', 'mobile MCP (Android)', SKIP, 'not an Android project', '');
  } else {
    const home = os.homedir();
    const files = [
      rel('.omp/mcp.json'), rel('.omp/.mcp.json'), rel('mcp.json'), rel('.mcp.json'),
      path.join(home, '.omp/agent/mcp.json'),
      rel('.claude/settings.json'), rel('.claude/settings.local.json'), rel('.cursor/mcp.json'),
    ];
    const wanted = /mobile-mcp|phonedriver|oh-my-android/;
    const found = [];
    for (const file of files) {
      try {
        const data = JSON.parse(read(file) || 'null');
        for (const key of ['mcpServers', 'servers', 'mcp']) {
          for (const name of Object.keys(data?.[key] || {})) if (wanted.test(name)) found.push(`${name} (${path.relative(root, file) || file})`);
        }
      } catch { /* absent or not JSON */ }
    }
    add('7', 'mobile MCP (Android)', found.length ? PASS : WARN, found.length ? found.join(', ') : 'no mobile-mcp / phonedriver / oh-my-android server configured',
      found.length ? '' : 'configure a device MCP server or `/teikk-qa` device evidence will not work');
  }
}

// 8. E2E tooling
{
  const declared = ((project || '').match(/^e2e:\s*(\S+)/m) || [])[1] || (spec ? labelValue(spec, 'E2E') : null) || 'none';
  const tools = { maestro: 'maestro', xcuitest: 'xcodebuild', integration_test: 'flutter' };
  const key = declared.replace(/[`'"]/g, '').toLowerCase();
  if (!tools[key]) {
    add('8', 'E2E tooling', SKIP, 'E2E: none', '');
  } else {
    const ok = onPath(tools[key]);
    add('8', 'E2E tooling', ok ? PASS : WARN, ok ? `${tools[key]} on PATH` : `${declared} declared but ${tools[key]} not on PATH`,
      ok ? '' : `install ${tools[key]} (availability is not proof of a test run)`);
  }
}

// 9. Tasks
{
  if (!spec) {
    add('9', 'Tasks plan + todo', SKIP, 'no spec yet', '');
  } else {
    const ok = fs.existsSync(rel('.teikk/tasks/plan.md')) && fs.existsSync(rel('.teikk/tasks/todo.md'));
    add('9', 'Tasks plan + todo', ok ? PASS : WARN, ok ? 'both present' : 'plan.md and/or todo.md missing', ok ? '' : 'run `/teikk-planning`');
  }
}

// 10. Git working tree
{
  const git = spawnSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' });
  if (git.error || git.status !== 0) {
    add('10', 'Git working tree', SKIP, 'not a git repository', '');
  } else {
    const lines = git.stdout.split('\n').filter(Boolean);
    const staged = lines.filter((l) => /^[MADRC]/.test(l)).length;
    add('10', 'Git working tree', lines.length ? WARN : PASS, lines.length ? `${lines.length} changed (${staged} staged, ${lines.length - staged} unstaged/untracked)` : 'clean',
      lines.length ? 'informational' : '');
  }
}

const count = (s) => results.filter((r) => r.status === s).length;
const table = [
  '| # | Check | Status | Details |',
  '|---|-------|--------|---------|',
  ...results.map((r) => `| ${r.id} | ${r.name} | ${r.status} | ${r.details.replace(/\|/g, '\\|')} |`),
].join('\n');
const actions = results.filter((r) => r.status === FAIL || r.status === WARN)
  .map((r) => `- ${r.status} ${r.id} ${r.name}: ${r.action || r.details}`);
const summary = `${count(PASS)} passes, ${count(WARN)} warnings, ${count(FAIL)} failures.`;
const report = `# teikk-agents-skills Doctor Report\nGenerated: ${new Date().toISOString()}\n\n## Checks\n\n${table}\n\n## Next Actions\n\n${actions.join('\n') || 'None.'}\n\n## Summary\n\n${summary}\n`;

fs.mkdirSync(rel('.teikk'), { recursive: true });
fs.writeFileSync(rel('.teikk/DOCTOR.md'), report);
process.stdout.write(`${table}\n\n${summary}\nReport: .teikk/DOCTOR.md\n`);
process.exit(count(FAIL) ? 1 : 0);
