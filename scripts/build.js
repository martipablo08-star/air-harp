// Bundles everything, hand-tracking models included, into one offline page: dist/index.html
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';

const root = new URL('../', import.meta.url);
const mediapipe = new URL('node_modules/@mediapipe/hands/', root);
const TRACKER_FILES = [
  'hands.binarypb',
  'hand_landmark_full.tflite',
  'hand_landmark_lite.tflite',
  'hands_solution_packed_assets.data',
  'hands_solution_packed_assets_loader.js',
  'hands_solution_simd_wasm_bin.js',
  'hands_solution_simd_wasm_bin.wasm',
];

const text = (path, base = root) => readFile(new URL(path, base), 'utf8');
const inline = (code) => `<script>\n${code.replaceAll('</script', '<\\/script')}\n</script>`;

const packed = {};
for (const name of TRACKER_FILES) {
  packed[name] = gzipSync(await readFile(new URL(name, mediapipe)), { level: 9 }).toString('base64');
}

const bundle = await build({
  entryPoints: [fileURLToPath(new URL('src/main.js', root))],
  bundle: true,
  format: 'iife',
  target: 'es2022',
  charset: 'utf8',
  write: false,
});

const styles = `<style>\n${await text('src/styles.css')}</style>`;
const scripts = [
  inline(`window.TRACKER_FILES = ${JSON.stringify(packed)};`),
  '<!-- MediaPipe Hands, Copyright The MediaPipe Authors, Apache License 2.0 -->',
  inline(await text('hands.js', mediapipe)),
  inline(bundle.outputFiles[0].text),
].join('\n');

const html = (await text('src/index.html'))
  .replace('<!-- build:styles -->', () => styles)
  .replace('<!-- build:scripts -->', () => scripts);

await mkdir(new URL('dist/', root), { recursive: true });
await writeFile(new URL('dist/index.html', root), html);
console.log(`dist/index.html  ${(html.length / 1e6).toFixed(1)} MB`);
