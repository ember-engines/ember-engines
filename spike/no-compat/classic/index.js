'use strict';

const { buildEngine } = require('ember-engines/lib/engine-addon');

module.exports = buildEngine({
  name: 'classic',
  lazyLoading: { enabled: true },
});
