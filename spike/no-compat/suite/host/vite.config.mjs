import { defineConfig } from 'vite';
import { extensions, ember, hbs } from '@embroider/vite';
import { babel } from '@rollup/plugin-babel';
import { engines } from 'ember-engines-runtime/vite';

// The ember-engines dummy app without @embroider/compat.
export default defineConfig({
  plugins: [
    engines(),
    // The dummy app's templates are still loose-mode .hbs files.
    hbs(),
    ember(),
    babel({ babelHelpers: 'runtime', extensions }),
  ],
});
