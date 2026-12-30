import Application from '@ember/application';
import compatModules from '@embroider/virtual/compat-modules';
import Resolver from 'ember-resolver';
import config from './config/environment.js';

// The rest of app/ and tests/ is generated from ../host by
// scripts/sync-suite-host-compat.mjs. Compat registers the engines, so there's no
// `virtual:ember-engines` here, and no v1 ember-engines either.
export default class App extends Application {
  modulePrefix = config.modulePrefix;
  Resolver = Resolver.withModules(compatModules);

  engines = {
    'ember-blog': {
      dependencies: {
        services: [{ 'data-store': 'store' }],
        externalRoutes: {
          home: 'application',
        },
      },
    },
    'ember-chat': {
      dependencies: {
        services: ['store'],
      },
    },
  };
}
