import { defineConfig } from 'rollup';
import { nodeResolve } from '@rollup/plugin-node-resolve';

export default defineConfig({
  input: 'dist/index.js',
  output: [
    { file: 'dist/bundle.cjs', format: 'cjs', sourcemap: true, exports: 'named' },
    { file: 'dist/bundle.mjs', format: 'es', sourcemap: true },
  ],
  external: ['lru-cache', 'bottleneck'],
  plugins: [nodeResolve({ preferBuiltins: true })],
});
