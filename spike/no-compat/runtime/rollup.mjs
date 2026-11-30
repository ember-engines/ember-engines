// Compiles an engine's Sass at build time, so a published engine ships plain
// CSS and keeps its `import './styles.scss'` as `import './styles.css'` (the
// import is what keeps the CSS in the engine's lazy chunk).
//
// Place it before `addon.keepAssets(['**/*.css', '**/*.scss'])`: this plugin's
// load hook compiles the file, and keepAssets emits it and keeps the import.

import { fileURLToPath } from 'node:url';

export function sass({ loadPaths = ['node_modules'] } = {}) {
  return {
    name: 'ember-engines-sass',

    async load(id) {
      if (!id.endsWith('.scss')) return;
      let { compileAsync, NodePackageImporter } = await import('sass-embedded');
      let result = await compileAsync(id, {
        loadPaths,
        importers: [new NodePackageImporter()],
      });
      for (let url of result.loadedUrls) {
        if (url.protocol === 'file:') this.addWatchFile(fileURLToPath(url));
      }
      return result.css;
    },

    generateBundle(_options, bundle) {
      for (let [fileName, file] of Object.entries(bundle)) {
        if (file.type === 'asset' && fileName.endsWith('.scss')) {
          delete bundle[fileName];
          this.emitFile({
            type: 'asset',
            fileName: fileName.replace(/\.scss$/, '.css'),
            source: file.source,
          });
        }
      }
      for (let file of Object.values(bundle)) {
        if (file.type === 'chunk') {
          file.code = file.code.replace(/(import\s*["'][^"']+)\.scss(["'])/g, '$1.css$2');
        }
      }
    },
  };
}
