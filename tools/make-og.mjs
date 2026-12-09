// Renders tools/og.html to og.jpg (1200x630), the card shown when the link is shared.
//   node tools/make-og.mjs
// Needs Google Chrome (macOS path below, or set CHROME=/path/to/chrome) and `sips` (macOS) for the JPEG step.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const chrome = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
if (!existsSync(chrome)) { console.error('Chrome not found. Set CHROME=/path/to/chrome'); process.exit(1); }

const tmp = mkdtempSync(join(tmpdir(), 'og-'));
const png = join(tmp, 'og.png');
try {
  execFileSync(chrome, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
    '--window-size=1200,630', '--virtual-time-budget=4000',
    '--user-data-dir=' + join(tmp, 'profile'),
    '--allow-file-access-from-files',
    '--screenshot=' + png,
    pathToFileURL(join(root, 'tools', 'og.html')).href,
  ], { stdio: 'ignore' });
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '86', png, '--out', join(root, 'og.jpg')], { stdio: 'ignore' });
  console.log('wrote og.jpg');
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
