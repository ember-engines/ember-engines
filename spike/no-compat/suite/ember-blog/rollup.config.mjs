import { babel } from '@rollup/plugin-babel';
import { Addon } from '@embroider/addon-dev/rollup';
import { fileURLToPath } from 'node:url';

const addon = new Addon({ srcDir: 'src', destDir: 'dist' });

export default {
  output: addon.output(),
  plugins: [
    // Components are public because compat resolves the engine's loose-mode
    // templates to them at build time. Route templates aren't: listed, each
    // would also be emitted as a template-only component.
    // The initializers are public only because the tests import them.
    addon.publicEntrypoints(['engine.js', 'components/**/*.js', 'routes.js', 'initializers/*.js', 'instance-initializers/*.js'], { exclude: ['templates/**'] }),
    addon.importMetaGlob(),
    addon.dependencies(),
    babel({
      extensions: ['.js', '.gjs'],
      babelHelpers: 'bundled',
      configFile: fileURLToPath(new URL('./babel.publish.config.cjs', import.meta.url)),
    }),
    addon.hbs(),
    addon.keepAssets(['**/*.css']),
    addon.clean(),
  ],
};
