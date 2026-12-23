'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'teikk-archive-'));
const teikk = path.join(root, '.teikk');
const archive = path.join(teikk, 'archive');
const today = new Date().toLocaleDateString('en-CA');

const active = {
  'spec/REQUEST.md': 'request\n',
  'spec/SPEC.md': '# Spec: Void\n',
  'tasks/plan.md': '# Plan\n',
  'tasks/todo.md': '- [x] Task 1: void\n',
  'tasks/phase-state.json': '{"Phase 1":{"startSha":"abc"}}\n',
  'SHIP-REPORT.md': 'GO\n',
};
const kept = {
  'spec/PROJECT.yaml': 'platform: android\n',
  'spec/PROJECT-MAP.md': '# Map\n',
  'PARKING-LOT.md': '# Parking Lot\n',
  'DECISIONS.md': '# Decisions\n',
};

function seed(files) {
  for (const [file, body] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(teikk, file)), { recursive: true });
    fs.writeFileSync(path.join(teikk, file), body);
  }
}

function run(...args) {
  const result = spawnSync('bash', [path.join(__dirname, 'archive-feature.sh'), ...args], {
    cwd: root,
    env: { ...process.env, REPO_ROOT: root },
    encoding: 'utf8',
  });
  if (result.error) throw result.error;
  return { status: result.status, output: result.stdout + result.stderr };
}

function assertFiles(dir, files, message) {
  for (const [file, body] of Object.entries(files)) {
    assert.equal(fs.readFileSync(path.join(dir, file), 'utf8'), body, `${message}: ${file}`);
  }
}

function assertGone(files) {
  for (const file of Object.keys(files)) {
    assert(!fs.existsSync(path.join(teikk, file)), `${file} still in the active slot`);
  }
}

try {
  let result = run('void');
  assert.equal(result.status, 0, result.output);
  assert.match(result.output, /nothing to archive/);
  assert(!fs.existsSync(archive), 'an empty run must not create an archive');

  seed({ ...active, ...kept });
  for (const slug of ['', '../escape', 'Has Space', 'trailing-']) {
    result = run(slug);
    assert.equal(result.status, 1, `slug "${slug}" must be rejected`);
  }
  assertFiles(teikk, active, 'a rejected slug must not move files');

  // The archive path is a file, so the copy cannot succeed.
  fs.writeFileSync(archive, 'blocked');
  result = run('void');
  assert.equal(result.status, 1, result.output);
  assert.match(result.output, /nothing was moved/);
  assertFiles(teikk, active, 'a failed copy must leave the originals');
  fs.rmSync(archive);

  result = run('void');
  assert.equal(result.status, 0, result.output);
  const first = path.join(archive, `${today}-void`);
  assertFiles(first, active, 'archived copy');
  assertGone(active);
  assertFiles(teikk, kept, 'project-level files must stay');

  const tasks = Object.fromEntries(Object.entries(active).filter(([file]) => file.startsWith('tasks/')));
  const replanned = { ...tasks, 'tasks/plan.md': '# Plan v2\n' };
  seed({ ...replanned, 'spec/SPEC.md': '# Spec: Refund\n' });
  result = run('void', 'tasks');
  assert.equal(result.status, 0, result.output);
  assertFiles(path.join(archive, `${today}-void-2`), replanned, 'same-day archive gets a suffix');
  assertFiles(first, active, 'an earlier archive must not be overwritten');
  assertGone(tasks);
  assert.equal(fs.readFileSync(path.join(teikk, 'spec/SPEC.md'), 'utf8'), '# Spec: Refund\n', 'tasks mode must keep the spec');

  result = run('void', 'everything');
  assert.equal(result.status, 1, 'an unknown mode must be rejected');

  console.log('test-archive-feature: 6 cases passed');
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
