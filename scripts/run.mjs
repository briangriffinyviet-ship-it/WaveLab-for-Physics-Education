import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const mode = process.argv[2];

// Some Windows hosts deny esbuild's cleanup inside the user-wide TEMP folder.
// Giving Vite/esbuild a project-local temp directory makes dev/build/preview
// deterministic without changing any application behaviour.
const localTemp = resolve(root, '.tmp');
mkdirSync(localTemp, { recursive: true });
const env = {
  ...process.env,
  TEMP: localTemp,
  TMP: localTemp,
  TMPDIR: localTemp,
};

function run(args) {
  const result = spawnSync(process.execPath, args, {
    cwd: root,
    env,
    stdio: 'inherit',
  });
  if (result.error) {
    console.error(result.error);
    process.exit(1);
  }
  if (result.status !== 0) process.exit(result.status ?? 1);
}

const tsc = resolve(root, 'node_modules/typescript/bin/tsc');
const vite = resolve(root, 'node_modules/vite/bin/vite.js');

if (mode === 'build') {
  run([tsc, '--noEmit']);
  run([vite, 'build']);
} else if (mode === 'dev') {
  run([vite, '--host', '127.0.0.1', '--port', '5173']);
} else if (mode === 'preview') {
  run([vite, 'preview', '--host', '127.0.0.1', '--port', '4173']);
} else {
  console.error('Usage: node scripts/run.mjs <build|dev|preview>');
  process.exit(1);
}
