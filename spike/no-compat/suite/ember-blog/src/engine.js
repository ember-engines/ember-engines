import Engine from 'ember-engines-runtime/engine';
import EmberBlogInitializer from './initializers/ember-blog-initializer.js';
import EmberBlogInstanceInitializer from './instance-initializers/ember-blog-instance-initializer.js';
import './styles/addon.css';

export default class EmberBlogEngine extends Engine {
  modules = import.meta.glob('./{components,controllers,routes,services,templates}/**/*.{js,gjs}', {
    eager: true,
  });

  engineName = 'ember-blog';

  dependencies = {
    services: ['data-store'],
    externalRoutes: ['home'],
  };
}

// The strict resolver doesn't look for initializers, so they're registered here.
EmberBlogEngine.initializer(EmberBlogInitializer);
EmberBlogEngine.instanceInitializer(EmberBlogInstanceInitializer);
