'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'teikk-phase-checks-'));
const specDir = path.join(root, '.teikk', 'spec');
const spec = path.join(specDir, 'SPEC.md');
const log = path.join(root, 'checks.log');
const build = 'Build: bash ./check.sh build\n';
const lint = 'Lint: bash ./check.sh lint\n';
const tests = 'Test: bash ./check.sh test\n';
const typecheck = 'Typecheck: `bash ./check.sh types`\n';

function run(gate, failure = '') {
  fs.writeFileSync(log, '');
  const result = spawnSync('bash', [path.join(__dirname, `check-phase-${gate}.sh`)], {
    cwd: specDir,
    env: { ...process.env, REPO_ROOT: root, FAIL_CHECK: failure },
    encoding: 'utf8',
  });
  if (result.error) throw result.error;
  return { status: result.status, output: result.stdout + result.stderr, checks: fs.readFileSync(log, 'utf8').trim() };
}

function expect(gate, status, checks, message, failure) {
  const result = run(gate, failure);
  assert.equal(result.status, status, result.output);
  assert.equal(result.checks, checks);
  assert.match(result.output, message);
}

try {
  fs.mkdirSync(specDir, { recursive: true });
  fs.writeFileSync(path.join(root, 'check.sh'), 'printf "%s\\n" "$1" >> checks.log\n[[ "$1" != "$FAIL_CHECK" ]]\n');
  fs.writeFileSync(path.join(root, '.teikk', 'SPEC.md'), build + lint + tests);
  expect('build', 0, 'build\nlint', /passed/);
  fs.writeFileSync(spec, build + lint + tests + typecheck);
  expect('build', 0, 'build\nlint\ntypes', /passed/);
  expect('build', 1, 'build\nlint\ntypes', /Typecheck command failed/, 'types');
  expect('tests', 0, 'test', /passed/);
  expect('tests', 1, 'test', /Test command failed/, 'test');
  fs.writeFileSync(spec, 'Build: N/A — interpreted application\n' + lint + tests);
  expect('build', 0, 'lint', /Build: N\/A — interpreted application/);
  fs.writeFileSync(spec, 'Build: N/A\n' + lint + tests);
  expect('build', 1, '', /requires a reason/);
  fs.writeFileSync(spec, 'Build: `N/A — `\n' + lint + tests);
  expect('build', 1, '', /requires a reason/);
  fs.writeFileSync(spec, build + lint + tests + 'Typecheck:   \n');
  expect('build', 1, '', /Typecheck/);
  fs.writeFileSync(spec, build + lint + tests + 'Typecheck: `  `\n');
  expect('build', 1, '', /Typecheck/);
  fs.writeFileSync(spec, build + tests);
  expect('build', 1, '', /must declare Lint:/);
  fs.writeFileSync(spec, build + lint);
  expect('build', 1, '', /must declare Test:/);
  expect('tests', 1, '', /must declare Test:/);
  fs.writeFileSync(spec, build + lint + 'Test: `  `\n');
  expect('tests', 1, '', /must declare Test:/);
  const prose = '# Spec\n\n## Tech Stack\nBuild: Gradle 8.7 (Kotlin DSL), AGP 8.5\nTest: JUnit 5\n\n## Commands\n';
  fs.writeFileSync(spec, prose + build + lint + tests);
  expect('build', 0, 'build\nlint', /passed/);
  expect('tests', 0, 'test', /passed/);
  // "Test (scoped):" must not shadow the full-suite "Test:" line.
  fs.writeFileSync(spec, prose + build + lint + 'Test (scoped): bash ./check.sh scoped\n' + tests);
  expect('tests', 0, 'test', /passed/);
  console.log('test-phase-checks: 17 cases passed');
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
