'use strict';

const fs = require('fs');
const path = require('path');

/**
 * Install-time rewrite of one persona copied into `.omp/agents/`. Sources stay
 * host-neutral; OMP gets frontmatter that restricts static review lanes and
 * isolates reviewers from the implementer's memory, and loses the `Model tier`
 * bullet because OMP dispatch ignores `model_tiers`.
 */
function transformOmpAgent(content, fields) {
  const stripped = content.replace(/^- \*\*Model tier:\*\*.*\r?\n?/gm, '');
  if (!fields) return stripped;
  const head = stripped.match(/^---\r?\n[\s\S]*?\r?\n(?=---\r?\n)/);
  if (!head) return stripped;
  const extra = Object.entries(fields).map(([key, value]) => `${key}: ${value}\n`).join('');
  return stripped.slice(0, head[0].length) + extra + stripped.slice(head[0].length);
}

/**
 * Applies `TARGETS.omp` agent/skill rules to files this run wrote under `toolDir`.
 * Only entries in `written` are touched, so user-owned files are never rewritten
 * or deleted.
 */
function applyOmpProfile(projectRoot, toolDir, profile, written) {
  const excluded = new Set([
    ...(profile.excludeAgents || []).map((n) => `${toolDir}/agents/${n}.md`),
  ]);
  const excludedSkillDirs = (profile.excludeSkills || []).map((n) => `${toolDir}/skills/${n}/`);

  for (let i = written.length - 1; i >= 0; i -= 1) {
    const rel = written[i];
    if (excluded.has(rel) || excludedSkillDirs.some((dir) => rel.startsWith(dir))) {
      fs.rmSync(path.join(projectRoot, rel), { force: true });
      written.splice(i, 1);
    }
  }
  for (const dir of excludedSkillDirs) {
    const abs = path.join(projectRoot, dir);
    if (fs.existsSync(abs) && fs.readdirSync(abs).length === 0) fs.rmSync(abs, { recursive: true });
  }

  const agentsPrefix = `${toolDir}/agents/`;
  for (const rel of written) {
    if (!rel.startsWith(agentsPrefix) || !rel.endsWith('.md')) continue;
    const name = path.posix.basename(rel, '.md');
    const abs = path.join(projectRoot, rel);
    fs.writeFileSync(abs, transformOmpAgent(fs.readFileSync(abs, 'utf8'), (profile.agentProfiles || {})[name]));
  }
}

module.exports = { applyOmpProfile, transformOmpAgent };
