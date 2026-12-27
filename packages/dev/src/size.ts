import { BasePlugin } from '@midwayjs/command-core';
import { lstatSync, readdirSync } from 'fs';
import { join } from 'path';

interface Entry {
  path: string;
  bytes: number;
}

const LIMIT = 10;

function recordLargest(list: Entry[], path: string, bytes: number) {
  if (list.length === LIMIT && bytes < list[LIMIT - 1].bytes) {
    return;
  }
  list.push({ path, bytes });
  list.sort((a, b) => b.bytes - a.bytes || a.path.localeCompare(b.path));
  if (list.length > LIMIT) {
    list.pop();
  }
}

function formatSize(bytes: number) {
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB'];
  let unit = 0;
  while (bytes >= 1024 && unit < units.length - 1) {
    bytes /= 1024;
    unit++;
  }
  return `${bytes.toFixed(2)} ${units[unit]}`;
}

function printLargest(label: string, list: Entry[]) {
  console.log(`\nLargest ${label} (top ${LIMIT}):`);
  if (!list.length) {
    console.log('  (none)');
  }
  for (const entry of list) {
    console.log(`  ${formatSize(entry.bytes)}  ${entry.path}`);
  }
}

export class SizePlugin extends BasePlugin {
  commands = {
    size: {
      usage: 'dev size',
      lifecycleEvents: ['do'],
    },
  };

  hooks = {
    'size:do': this.handleSize.bind(this),
  };

  async handleSize() {
    const files: Entry[] = [];
    const directories: Entry[] = [];
    let fileCount = 0;
    let directoryCount = 0;
    let skipped = 0;

    // Return each subtree's total once, without following symbolic links.
    function scan(dir: string): number {
      let total = 0;
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        try {
          const stat = lstatSync(path);
          if (stat.isFile()) {
            fileCount++;
            total += stat.size;
            recordLargest(files, path, stat.size);
          } else if (stat.isDirectory()) {
            const bytes = scan(path);
            directoryCount++;
            total += bytes;
            recordLargest(directories, path, bytes);
          }
        } catch (err) {
          if (!err.code) {
            throw err;
          }
          skipped++;
        }
      }
      return total;
    }

    const total = scan('.');
    console.log(`Total size: ${formatSize(total)}`);
    console.log(`Files: ${fileCount}`);
    console.log(`Directories: ${directoryCount}`);
    printLargest('files', files);
    printLargest('directories', directories);
    if (skipped) {
      console.warn(`Inaccessible entries skipped: ${skipped}. Totals may be incomplete.`);
    }
  }
}
