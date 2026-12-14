'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'teikk-traceability-'));
const tasks = path.join(root, '.teikk/tasks');
const run = (...args) => spawnSync('bash', [path.join(__dirname, 'check-traceability.sh'), ...args], {
  env: { ...process.env, REPO_ROOT: root }, encoding: 'utf8',
});
const expect = (status, output, ...args) => {
  const result = run(...args);
  assert.equal(result.status, status, result.error?.message ?? result.stderr);
  assert.match(result.stdout, output);
};
try {
  expect(0, /^SKIP .*no plan/);
  fs.mkdirSync(tasks, { recursive: true });
  const plan = body => fs.writeFileSync(path.join(tasks, 'plan.md'), body);
  plan('### Phase 1: Empty\n');
  expect(0, /^SKIP .*no ACs/);
  plan('### Phase 1: Ready\n- [ ] [AC] → `MissingTest.method`\n### Phase 2: Later\n- [ ] [AC] → `NoMethod`\n');
  expect(0, /AC mapping syntax valid \(behavior not verified\)/, 'Phase 1');
  expect(1, /NoMethod/, '--all');
  plan('- [ ] [AC] → `MockTest.method`\n');
  expect(1, /MockTest.method/);
  console.log('test-traceability: 5 cases passed');
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
