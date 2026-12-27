// Run after building with: node test/size.js
const assert = require('assert').strict;
const { execFileSync } = require('child_process');
const { mkdirSync, mkdtempSync, removeSync, symlinkSync, writeFileSync } = require('fs-extra');
const { tmpdir } = require('os');
const { join } = require('path');

const cwd = mkdtempSync(join(tmpdir(), 'dev-size-'));
const cli = join(__dirname, '../bin/dev.js');
const size = () => execFileSync(process.execPath, [cli, 'size'], { cwd, encoding: 'utf8', timeout: 10000 }).trim();

try {
  const empty = size();
  assert.ok(empty.includes('Total size: 0.00 B\nFiles: 0\nDirectories: 0'));
  assert.equal(empty.split('(none)').length - 1, 2);

  const nested = join('my dir', 'nested');
  mkdirSync(join(cwd, nested), { recursive: true });
  writeFileSync(join(cwd, nested, 'data'), Buffer.alloc(1536));
  writeFileSync(join(cwd, '.hidden'), Buffer.alloc(512));
  symlinkSync(cwd, join(cwd, 'loop'), 'junction');
  const report = size();
  assert.ok(report.includes('Total size: 2.00 KiB\nFiles: 2\nDirectories: 2'));
  assert.ok(report.includes(`1.50 KiB  ${join(nested, 'data')}`));
  assert.ok(report.includes('512.00 B  .hidden'));
  assert.ok(report.includes(`1.50 KiB  my dir\n  1.50 KiB  ${nested}`));

  for (let i = 1; i <= 12; i++) {
    const dir = join(cwd, 'dir-' + i);
    mkdirSync(dir);
    writeFileSync(join(dir, 'file'), Buffer.alloc(i * 1024));
  }
  const [summary, files, directories] = size().split('\n\n');
  assert.equal(summary, 'Total size: 80.00 KiB\nFiles: 14\nDirectories: 14');
  const top = Array.from({ length: 10 }, (_, i) => 12 - i);
  assert.deepEqual(files.split('\n').slice(1),
    top.map(i => `  ${i}.00 KiB  ${join('dir-' + i, 'file')}`));
  assert.deepEqual(directories.split('\n').slice(1),
    top.map(i => `  ${i}.00 KiB  dir-${i}`));
} finally {
  removeSync(cwd);
}
