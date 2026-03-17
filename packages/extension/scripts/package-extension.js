import { existsSync, rmSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { spawnSync } from 'child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');
const dist = resolve(root, 'dist');
const output = resolve(root, 'webclaw-extension.zip');

if (!existsSync(dist)) {
  throw new Error(`Build output not found at ${dist}. Run pnpm -C packages/extension build first.`);
}

rmSync(output, { force: true });

const result = spawnSync('zip', ['-r', output, '.'], {
  cwd: dist,
  stdio: 'inherit',
});

if (result.error) {
  throw result.error;
}

if (result.status !== 0) {
  throw new Error(`zip exited with status ${result.status}`);
}

console.log(`Packaged extension at ${output}`);
