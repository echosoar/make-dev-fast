'use strict';

const assert = require('assert');
const { spawnSync } = require('child_process');
const { mkdtempSync, outputJsonSync, removeSync, writeFileSync } = require('fs-extra');
const { tmpdir } = require('os');
const { join } = require('path');
const { checkVersions } = require('../dist/check');

const cwd = mkdtempSync(join(tmpdir(), 'dev-check-'));
const manifest = join(cwd, 'package.json');
const installed = join(cwd, 'node_modules', 'node-sass', 'package.json');

function run(args, exitCode, expected) {
  const result = spawnSync(process.execPath, [join(__dirname, '../bin/dev.js'), ...args], {
    cwd, encoding: 'utf8',
  });
  const output = result.stdout + result.stderr;
  assert.strictEqual(result.status, exitCode, output);
  assert.ok(output.includes(expected), output);
}

try {
  run(['-h'], 0, 'dev check');
  run(['check'], 1, 'No package.json');
  writeFileSync(manifest, '{');
  run(['check'], 1, 'Cannot read package.json');
  outputJsonSync(manifest, {});
  run(['check'], 0, 'No engines.node');
  outputJsonSync(manifest, { engines: { node: process.versions.node } });
  run(['check'], 0, '[ok] engines.node');
  outputJsonSync(manifest, { engines: { node: '<0.0.0' } });
  run(['check'], 1, '[error] engines.node');
  outputJsonSync(manifest, { engines: { node: 'invalid' } });
  run(['check'], 1, 'Invalid engines.node');

  outputJsonSync(manifest, { engines: { node: '16.x || 18.x' }, devDependencies: { 'node-sass': '^6.0.0' } });
  assert.deepStrictEqual(checkVersions(cwd, '16.0.0').map(c => c.status), ['ok', 'ok']);
  assert.deepStrictEqual(checkVersions(cwd, '18.0.0').map(c => c.status), ['ok', 'error']);
  assert.deepStrictEqual(checkVersions(cwd, '22.0.0').map(c => c.status), ['error', 'error']);

  outputJsonSync(manifest, { dependencies: { 'node-sass': 'invalid' } });
  run(['check'], 1, 'node-sass');
  assert.strictEqual(checkVersions(cwd, '18.0.0')[0].status, 'error');
  outputJsonSync(manifest, { dependencies: { 'node-sass': '>=6' } });
  assert.strictEqual(checkVersions(cwd, '18.0.0')[0].status, 'warn');
  for (const [node, sass, status] of [
    ['14.0.0', '4.13.1', 'error'],
    ['14.0.0', '4.14.0', 'ok'],
    ['17.0.0', '7.0.3', 'ok'],
    ['17.0.0', '8.0.0', 'error'],
    ['18.0.0', '6.0.1', 'error'],
    ['18.0.0', '8.0.0', 'ok'],
    ['20.0.0', '9.0.0', 'ok'],
    ['22.0.0', '9.0.0', 'error'],
    ['16.0.0', 'invalid', 'error'],
  ]) {
    outputJsonSync(installed, { version: sass });
    assert.strictEqual(checkVersions(cwd, node)[0].status, status, `Node.js ${node}, node-sass ${sass}`);
  }
} finally {
  removeSync(cwd);
}
