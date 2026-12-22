import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const carWebDir = resolve(__dirname, '..');
const repoRoot = resolve(carWebDir, '..');
const pkgDir = resolve(carWebDir, 'sdk-pkg');

mkdirSync(pkgDir, { recursive: true });

const webPkg = JSON.parse(readFileSync(resolve(carWebDir, 'package.json'), 'utf8'));
const version = process.env.SDK_VERSION?.replace(/^v/, '') || webPkg.version;

const sdkManifest = {
  name: '@watton-chen/carcast-sdk',
  version,
  description: 'TypeScript and browser SDK for JY Cast Car Cockpit custom HTML sites and interactive wallpapers.',
  license: 'MIT',
  type: 'module',
  main: './dist/carcast-sdk.iife.js',
  module: './dist/carcast-sdk.es.js',
  types: './dist/types/sdk/carcast-sdk.d.ts',
  exports: {
    '.': {
      types: './dist/types/sdk/carcast-sdk.d.ts',
      import: './dist/carcast-sdk.es.js',
      default: './dist/carcast-sdk.iife.js'
    }
  },
  files: ['dist', 'README.md', 'LICENSE'],
  repository: {
    type: 'git',
    url: 'https://github.com/watton-chen/carcast.git',
    directory: 'car-web'
  },
  homepage: 'https://github.com/watton-chen/carcast#readme',
  publishConfig: {
    registry: 'https://npm.pkg.github.com'
  },
  keywords: ['jycast', 'carcast', 'car-browser', 'cockpit', 'webrtc', 'sdk']
};

writeFileSync(resolve(pkgDir, 'package.json'), JSON.stringify(sdkManifest, null, 2) + '\n', 'utf8');

const sdkReadme = resolve(carWebDir, 'src/sdk/README.md');
if (existsSync(sdkReadme)) {
  cpSync(sdkReadme, resolve(pkgDir, 'README.md'));
}

const rootLicense = resolve(repoRoot, 'LICENSE');
if (existsSync(rootLicense)) {
  cpSync(rootLicense, resolve(pkgDir, 'LICENSE'));
}

console.log(`Prepared @watton-chen/carcast-sdk@${version} in ${pkgDir}`);
