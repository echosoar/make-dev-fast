const { execFileSync } = require('child_process');
const { mkdtempSync, removeSync } = require('fs-extra');
const { tmpdir } = require('os');
const { join } = require('path');

const cli = join(__dirname, '../bin/dev.js');
const cwd = mkdtempSync(join(tmpdir(), 'make-dev-fast-'));
const run = (file, args) => execFileSync(file, args, { cwd, encoding: 'utf8' }).trim();
const git = (...args) => run('git', args);
const devGit = (...args) => run(process.execPath, [cli, 'git', ...args]);

beforeAll(() => {
  git('init', '-q');
  git('config', 'user.name', 'Test');
  git('config', 'user.email', 'test@example.invalid');
  git('config', 'commit.gpgsign', 'false');
  git('commit', '-q', '--allow-empty', '-m', 'Initial commit');
});

afterAll(() => removeSync(cwd));

test('dev git still prints repository information as JSON', () => {
  expect(JSON.parse(devGit())).toHaveProperty('name', 'Test');
});

test('dev git merge info lists only merges reachable from HEAD', () => {
  const branch = git('symbolic-ref', '--short', 'HEAD');
  git('checkout', '-qb', 'topic');
  git('checkout', '-qb', 'subtopic');
  git('commit', '-q', '--allow-empty', '-m', 'Ordinary commit');
  git('checkout', '-q', 'topic');
  git('merge', '--no-ff', 'subtopic', '-m', 'Merge subtopic');
  git('checkout', '-q', branch);
  git('merge', '--no-ff', 'topic', '-m', 'Merge topic');
  const head = git('rev-parse', 'HEAD');
  const output = devGit('merge', 'info');
  expect(output.split(/\r?\n/)).toEqual([
    git('show', '-s', '--format=%h %cs %s [%p]', 'HEAD'),
    git('show', '-s', '--format=%h %cs %s [%p]', 'topic'),
  ]);
  expect(git('rev-parse', 'HEAD')).toBe(head);

  git('checkout', '-q', 'subtopic');
  expect(devGit('merge', 'info')).toBe('');
});
