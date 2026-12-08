'use strict';

module.exports = {
  plugins: [
    ['babel-plugin-ember-template-compilation', { targetFormat: 'hbs', transforms: [] }],
    ['module:decorator-transforms', { runtime: { import: 'decorator-transforms/runtime-esm' } }],
    // Joins each component's .hbs to its class, as ember-cli-htmlbars did in v1.
    '@embroider/addon-dev/template-colocation-plugin',
  ],
  generatorOpts: { compact: false },
};
