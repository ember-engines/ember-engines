import { babel } from '@rollup/plugin-babel';
import { Addon } from '@embroider/addon-dev/rollup';
import { fileURLToPath } from 'node:url';

const addon = new Addon({ srcDir: 'src', destDir: 'dist' });

export default {
  output: addon.output(),
  plugins: [
    // engine.js imports the rest. The components are public for the host's
    // re-exports, and the initializers for the tests that import them.
    addon.publicEntrypoints(['engine.js', 'routes.js', 'components/**/*.js', 'initializers/*.js', 'instance-initializers/*.js']),
    addon.importMetaGlob(),
    addon.dependencies(),
    babel({
      extensions: ['.js', '.gjs'],
      babelHelpers: 'bundled',
      configFile: fileURLToPath(new URL('./babel.publish.config.cjs', import.meta.url)),
    }),
    addon.gjs(),
    addon.keepAssets(['**/*.css']),
    addon.clean(),
  ],
};
