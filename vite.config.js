import {defineConfig} from 'vite';
import {copyFileSync,readFileSync} from 'node:fs';
import {buildWorker} from './pwa-build.js';
import {isPreviewBuild} from './release-mode.js';
export default defineConfig({
 build:{rollupOptions:{input:{index:'index.html',password:'password.html'}}},
 define:{__IFT_PREVIEW__:JSON.stringify(isPreviewBuild(process.env))},
 plugins:[{name:'pwa-assets',closeBundle(){
  for(const file of ['manifest.webmanifest','icon.svg','icon-192.png','icon-512.png','apple-touch-icon.png','favicon-32.png'])copyFileSync(file,`dist/${file}`);
  buildWorker('dist',readFileSync('sw.js','utf8'));
 }}]
});
