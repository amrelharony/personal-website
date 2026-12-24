#!/usr/bin/env node
// Rebuilds the site's own copy of three.js: one minified module holding only
// the classes named below. Add a class here when a scene needs it, then run
//   node scripts/vendor-three.mjs
// It needs npm registry access and leaves package.json alone.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const THREE = '0.188.0';
const ESBUILD = '0.28.2';
const classes = [
  'ACESFilmicToneMapping', 'AmbientLight', 'BackSide', 'BoxGeometry', 'BufferAttribute', 'BufferGeometry',
  'CanvasTexture', 'Color', 'CylinderGeometry', 'DirectionalLight', 'DoubleSide', 'ExtrudeGeometry', 'Group',
  'HemisphereLight', 'InstancedBufferAttribute', 'InstancedMesh', 'LatheGeometry', 'Matrix4', 'Mesh', 'MeshBasicMaterial', 'MeshPhysicalMaterial', 'MeshStandardMaterial',
  'NeutralToneMapping', 'PCFShadowMap', 'PMREMGenerator', 'Path', 'PerspectiveCamera', 'PlaneGeometry', 'Quaternion',
  'RepeatWrapping', 'SRGBColorSpace', 'Scene', 'ShadowMaterial', 'Shape', 'ShapeGeometry', 'SphereGeometry',
  'TextureLoader', 'TorusGeometry', 'Vector2', 'Vector3', 'WebGLRenderer',
];

const out = fileURLToPath(new URL(`../Js/vendor/three-${THREE}/`, import.meta.url));
const work = mkdtempSync(join(tmpdir(), 'vendor-three-'));
try {
  writeFileSync(join(work, 'package.json'), '{"private":true}');
  execFileSync('npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund', `three@${THREE}`, `esbuild@${ESBUILD}`],
    { cwd: work, stdio: 'inherit' });
  writeFileSync(join(work, 'entry.js'), `export { ${classes.join(', ')} } from 'three';\n`);
  mkdirSync(out, { recursive: true });
  execFileSync(join(work, 'node_modules/.bin/esbuild'), ['entry.js', '--bundle', '--minify', '--format=esm',
    '--target=es2022', '--legal-comments=inline', `--outfile=${join(out, 'three.min.js')}`], { cwd: work, stdio: 'inherit' });
  copyFileSync(join(work, 'node_modules/three/LICENSE'), join(out, 'LICENSE'));
} finally {
  rmSync(work, { recursive: true, force: true });
}
