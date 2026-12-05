import Application from '@ember/application';
import * as UiIntl from 'ui-kit/services/ui-intl';
// This engine, eager and from source, and the engines it depends on
// (comments), found by the plugin.
import { modules as engineModules } from 'virtual:ember-engines';
import config from './config.js';
import Router from './router.js';

export default class DemoApp extends Application {
  modules = {
    './router': Router,
    './config/environment': config,
    ...import.meta.glob('./{routes,templates,controllers,services}/**/*.{js,gjs}', { eager: true }),
    './services/ui-intl': UiIntl,
    ...engineModules,
  };

  // A stand-in for the host's side of the contract.
  engines = {
    blog: {
      dependencies: { services: ['session'], externalRoutes: { home: 'index', item: 'item', other: 'index' } },
    },
    comments: { dependencies: { services: ['session'], externalRoutes: { home: 'index' } } },
  };
}
