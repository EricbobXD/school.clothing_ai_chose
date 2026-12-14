import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({command})=>({
  plugins: [react()],
  build: {rollupOptions: {input: {main:'index.html',aestheticReview:'aesthetic-review.html'}}},
  server: {watch: {ignored: ['**/test-results/**','**/release-test-results/**','**/playwright-report/**','**/.tmp/**']}},
  base: command === 'build' && process.env.GITHUB_ACTIONS === 'true' ? '/school.clothing_ai_chose/' : './',
}));
