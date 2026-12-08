import Application from '@ember/application';
import { modules as engineModules } from 'virtual:ember-engines';
import config from './config/environment.js';
import Router from './router.js';

export default class App extends Application {
  modules = {
    './router': Router,
    './config/environment': config,
    ...import.meta.glob('./{components,controllers,routes,services}/**/*.js', { eager: true }),
    ...import.meta.glob('./templates/**/*.hbs', { eager: true }),
    ...engineModules,
  };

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
