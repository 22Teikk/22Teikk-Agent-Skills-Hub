'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const REPO_ROOT = path.resolve(__dirname, '..');
const CLI = path.join(REPO_ROOT, 'bin', 'teikk-agents-skills.js');

const SPEC = `# Spec

## Objective
x
## Tech Stack
Build: Gradle 8.7
## Architecture
x
## Observability
x
## Commands
Build: bash build.sh
Lint: bash lint.sh
Test: bash test.sh
## Testing Strategy
Traceability Matrix
## Boundaries
x
## Open Questions
- [x] done
`;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'teikk-doctor-'));
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'teikk-doctor-home-'));

function write(rel, content) {
  const abs = path.join(tmp, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content);
}

// Returns { status, rows } where rows maps check id to its status cell.
function doctor() {
  const r = spawnSync(process.execPath, [path.join(REPO_ROOT, 'scripts', 'doctor.js')], {
    cwd: tmp,
    env: { ...process.env, REPO_ROOT: tmp, HOME: home },
    encoding: 'utf8',
  });
  assert.ifError(r.error);
  const rows = {};
  for (const m of r.stdout.matchAll(/^\| (\w+) \| [^|]+ \| ([^|]+) \|/gm)) rows[m[1]] = m[2].trim();
  return { status: r.status, rows, out: r.stdout + r.stderr };
}

try {
  write('package.json', '{ "name": "fixture-app" }\n');
  const init = spawnSync(process.execPath, [CLI, 'init', 'omp', '--cwd', tmp, '--package-root', REPO_ROOT], { encoding: 'utf8' });
  assert.equal(init.status, 0, init.stderr);
  write('.teikk/spec/SPEC.md', SPEC);
  write('.teikk/spec/PROJECT.yaml', 'name: demo\nplatform: generic\ndomain: generic\nci: none\ne2e: none\n');

  let r = doctor();
  assert.equal(r.status, 0, r.out);
  assert.ok(!Object.values(r.rows).includes('✗'), r.out);
  assert.ok(fs.existsSync(path.join(tmp, '.teikk', 'DOCTOR.md')));

  write('.teikk/spec/PROJECT.yaml', 'name: demo\nplatforms: [android]\n');
  r = doctor();
  assert.equal(r.status, 1, r.out);
  assert.equal(r.rows['4'], '✗');

  write('.teikk/spec/PROJECT.yaml', 'name: demo\nplatform: android\nlogging:\n  library: Timber\n');
  fs.mkdirSync(path.join(tmp, '.omp', 'skills', 'android-di-and-build'), { recursive: true });
  r = doctor();
  assert.equal(r.rows['4'], '✓', r.out);
  assert.equal(r.rows['7'], '⚠', r.out);

  write('.omp/mcp.json', JSON.stringify({ mcpServers: { phonedriver: { command: 'x' } } }));
  r = doctor();
  assert.equal(r.rows['7'], '✓', r.out);

  // A prose "Build:" in Tech Stack must not satisfy the Commands contract.
  write('.teikk/spec/SPEC.md', SPEC.replace(/Build: bash build.sh\nLint: bash lint.sh\nTest: bash test.sh\n/, ''));
  r = doctor();
  assert.equal(r.status, 1, r.out);
  assert.equal(r.rows['4a'], '✗', r.out);

  write('.teikk/spec/SPEC.md', SPEC.replace('## Commands', '## Command list'));
  r = doctor();
  assert.equal(r.rows['3'], '⚠', r.out);

  console.log('test-doctor: 6 scenarios passed');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.rmSync(home, { recursive: true, force: true });
}
