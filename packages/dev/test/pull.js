// Run after building the CLI: node --test test/pull.js
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');

function setup(t) {
  const root = mkdtempSync(join(tmpdir(), 'dev-pull-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const remote = join(root, 'remote repo');
  const local = join(root, 'local');
  const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
  git(root, 'init', '-q', '-b', 'main', remote);
  git(remote, 'config', 'user.name', 'Test');
  git(remote, 'config', 'user.email', 'test@example.com');
  const commit = () => git(remote, 'commit', '-qm', 'test', '--allow-empty', '--no-gpg-sign');
  commit();
  git(root, 'clone', '-q', '-o', 'team', remote, local);
  const repo = (...args) => git(local, ...args);
  repo('config', 'user.name', 'Test');
  repo('config', 'user.email', 'test@example.com');
  const run = (args, input = '') => spawnSync(process.execPath, [join(__dirname, '../bin/dev.js'), ...args], {
    cwd: local, input, encoding: 'utf8', timeout: 15000
  });
  return {
    repo,
    run,
    advance(branch) {
      if (branch) git(remote, 'checkout', '-qb', branch);
      commit();
      return git(remote, 'rev-parse', 'HEAD');
    },
    lock() {
      const locked = 'locked:' + repo('remote', 'get-url', 'team');
      repo('remote', 'set-url', 'team', locked);
      return locked;
    },
  };
}

test('pull defaults to the current branch and pl accepts a branch name', t => {
  const { repo, run, advance } = setup(t);
  for (const branch of [undefined, 'feature/one', '001', 'fix/a&b']) {
    const expected = advance(branch);
    const result = run(branch ? ['pl', branch] : ['pull']);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(repo('rev-parse', 'HEAD'), expected);
    assert.equal(repo('branch', '--show-current'), 'main');
  }
});

test('pull -l can select a new remote branch while preserving the lock', t => {
  const { repo, run, advance, lock } = setup(t);
  const expected = advance('topic/two');
  const locked = lock();
  const result = run(['pull', '-l'], 'topic/two\r');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(repo('rev-parse', 'HEAD'), expected);
  assert.equal(repo('branch', '--show-current'), 'main');
  assert.equal(repo('remote', 'get-url', 'team'), locked);
});

test('cancelling the picker or specifying a missing branch leaves HEAD and the lock intact', t => {
  const { repo, run, advance, lock } = setup(t);
  const before = repo('rev-parse', 'HEAD');
  advance();
  const locked = lock();
  const cancelled = run(['pl', '-l'], '\x03');
  assert.equal(cancelled.status, 0, cancelled.stderr);
  assert.equal(repo('rev-parse', 'HEAD'), before);
  assert.equal(repo('remote', 'get-url', 'team'), locked);
  const missing = run(['pull', 'missing']);
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /missing/);
  assert.equal(repo('rev-parse', 'HEAD'), before);
  assert.equal(repo('remote', 'get-url', 'team'), locked);
});
