import Application from '@ember/application';
import * as UiIntl from 'ui-kit/services/ui-intl';
import { modules as engineModules } from 'virtual:ember-engines';
import config from './config/environment.js';
import Router from './router.js';

export default class App extends Application {
  modules = {
    './router': Router,
    './config/environment': config,
    ...import.meta.glob('./{routes,templates,controllers,services}/**/*.{js,gjs,ts,gts}', {
      eager: true,
    }),
    './services/ui-intl': UiIntl,
    // Every route map and eager engine, nested ones included. Lazy engines
    // aren't here until their first visit: `virtual:ember-engines` lists them
    // in `_embroiderEngineBundles_`, where @embroider/router finds them.
    ...engineModules,
  };

  // The host's side of each engine's contract, keyed by engine name. Ember builds
  // routable engine instances from the root owner, so nested engines are listed
  // here too.
  engines = {
    blog: {
      dependencies: {
        services: ['session'],
        externalRoutes: { home: 'account', item: 'item', other: 'blog-two' },
      },
    },
    comments: {
      dependencies: { services: ['session'], externalRoutes: { home: 'index' } },
    },
    shop: { dependencies: { services: ['session'] } },
    widget: { dependencies: { services: ['session'] } },
  };
}
