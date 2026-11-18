// every check a change must pass before it's committed: `npm run check:pr`. runs them all (one failure doesn't hide
// the next), prints the output of the ones that failed, and exits 1 if any did. when a rule is added to CLAUDE.md,
// add its check to scripts/check-repo.mjs or scripts/check-build.mjs, and prove it fails once on a broken input.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// a command that passes when it exits 0
const command = (cmd, args) => () => {
  const result = spawnSync(cmd, args, { cwd: root, encoding: 'utf8', env: { ...process.env, FORCE_COLOR: '0' } });
  return { ok: result.status === 0, output: `${result.stdout ?? ''}${result.stderr ?? ''}${result.error ? String(result.error) : ''}` };
};

// a Learn by Doing placeholder left in the code means a piece of it was never written
function noTodoHuman() {
  const marker = ['TODO', '(human)'].join('');
  // code only: the docs mention the marker by name
  const result = spawnSync('git', ['grep', '-n', '-I', '--untracked', '-F', marker, '--', '*.ts', '*.mjs', '*.js', '*.astro', '*.css'], { cwd: root, encoding: 'utf8' });
  // git grep exits 1 when nothing matches, which is the passing case
  return { ok: result.status === 1, output: result.stdout || result.stderr };
}

// order matters where a step reads another's output: the csp check loads dist/ from the build
const checks = [
  { name: 'types: astro check', run: command('npx', ['astro', 'check']) },
  { name: 'build, then seo, a11y and csp rules on every page', run: command('npm', ['run', 'build']) },
  { name: 'csp in a real browser (chromium, light and dark)', run: command('npm', ['run', 'check:csp']) },
  { name: 'known vulnerabilities (production dependencies, minus the accepted list)', run: command('node', ['scripts/check-audit.mjs']) },
  { name: 'repo: secrets, private email, deploy hardening, files that change together', run: command('node', ['scripts/check-repo.mjs']) },
  { name: 'no Learn by Doing placeholders left', run: noTodoHuman },
];

const failed = [];
for (const check of checks) {
  const started = Date.now();
  // in a terminal, show what's running and overwrite it with the result; piped (ci, a subagent), print only the result
  if (process.stdout.isTTY) process.stdout.write(`… ${check.name}`);
  const { ok, output } = check.run();
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  process.stdout.write(`${process.stdout.isTTY ? '\r' : ''}${ok ? '✓' : '✗'} ${check.name} (${seconds}s)\n`);
  if (!ok) failed.push({ ...check, output });
}

for (const { name, output } of failed) {
  // the end of the output is where the error is; long logs would bury it
  const lines = output.trim().split('\n');
  console.log(`\n── ${name} ${'─'.repeat(Math.max(0, 60 - name.length))}`);
  if (lines.length > 60) console.log(`… (${lines.length - 60} earlier lines hidden)`);
  console.log(lines.slice(-60).join('\n'));
}

console.log(failed.length ? `\n${failed.length} of ${checks.length} checks failed` : `\nall ${checks.length} checks passed`);
process.exitCode = failed.length ? 1 : 0;
