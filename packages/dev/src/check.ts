import { BasePlugin } from '@midwayjs/command-core';
import { existsSync, readJsonSync } from 'fs-extra';
import { join } from 'path';
import { intersects, major, satisfies, subset, valid, validRange } from 'semver';

// https://github.com/sass/node-sass#node-version-support-policy
const nodeSassRanges: Record<number, string> = {
  8: '>=4.5.3 <5',
  10: '>=4.9 <6',
  11: '>=4.10 <5',
  12: '>=4.12 <8',
  13: '>=4.13 <5',
  14: '>=4.14 <9',
  15: '>=5 <7',
  16: '>=6',
  17: '>=7 <8',
  18: '>=8',
  19: '>=8',
  20: '>=9',
};

type Check = { status: 'ok' | 'warn' | 'error'; message: string };

function checkNodeSass(cwd: string, version: string, declared: string): Check {
  const node = major(version);
  const range = node < 8 ? '<5' : nodeSassRanges[node];
  if (!range) {
    return { status: 'error', message: `node-sass does not list support for Node.js ${node}` };
  }

  const file = join(cwd, 'node_modules', 'node-sass', 'package.json');
  if (existsSync(file)) {
    const installed = readJsonSync(file, { throws: false })?.version;
    if (!valid(installed)) {
      return { status: 'error', message: 'Invalid installed node-sass version' };
    }
    return {
      status: satisfies(installed, range) ? 'ok' : 'error',
      message: `node-sass ${installed} (installed), Node.js ${node} requires ${range}`,
    };
  }

  if (typeof declared !== 'string' || !validRange(declared)) {
    return { status: 'error', message: `Cannot check node-sass range: ${declared}` };
  }
  const message = `node-sass ${declared} (declared only), Node.js ${node} requires ${range}`;
  if (!intersects(declared, range)) {
    return { status: 'error', message };
  }
  if (!subset(declared, range)) {
    return { status: 'warn', message: `${message}. Check again after installation.` };
  }
  return { status: 'ok', message };
}

export function checkVersions(cwd: string, version: string): Check[] {
  const file = join(cwd, 'package.json');
  if (!existsSync(file)) {
    return [{ status: 'error', message: 'No package.json in the current directory' }];
  }
  const pkg = readJsonSync(file, { throws: false });
  if (!pkg || typeof pkg !== 'object' || Array.isArray(pkg)) {
    return [{ status: 'error', message: 'Cannot read package.json in the current directory' }];
  }
  const checks: Check[] = [];
  const engine = pkg.engines?.node;
  if (engine !== undefined) {
    if (typeof engine !== 'string' || !validRange(engine)) {
      checks.push({ status: 'error', message: `Invalid engines.node range: ${engine}` });
    } else {
      checks.push({ status: satisfies(version, engine) ? 'ok' : 'error', message: `engines.node ${engine}` });
    }
  }
  const sass = pkg.dependencies?.['node-sass'] ?? pkg.devDependencies?.['node-sass'];
  if (sass !== undefined) {
    checks.push(checkNodeSass(cwd, version, sass));
  }
  return checks;
}

export class CheckPlugin extends BasePlugin {
  commands = {
    check: {
      usage: 'dev check',
      lifecycleEvents: ['do'],
    },
  };

  hooks = {
    'check:do': this.handleCheck.bind(this),
  };

  async handleCheck() {
    console.log(`Node.js ${process.version}`);
    const checks = checkVersions(process.cwd(), process.versions.node);
    if (!checks.length) {
      console.log('No engines.node or node-sass requirement found.');
    }
    for (const check of checks) {
      console.log(`[${check.status}] ${check.message}`);
      if (check.status === 'error') {
        process.exitCode = 1;
      }
    }
  }
}
