import Engine from 'ember-engines-runtime/engine';
import EmberBlogInitializer from './initializers/ember-blog-initializer.js';
import EmberBlogInstanceInitializer from './instance-initializers/ember-blog-instance-initializer.js';
// Template-only components: no .js to glob.
import * as HelloWorld from './components/hello-world';
import * as PrettyColor from './components/pretty-color';
import './styles/addon.css';

export default class Eng extends Engine {
  modules = {
    ...import.meta.glob('./{components,controllers,routes,services}/**/*.js', { eager: true }),
    ...import.meta.glob('./templates/**/*.hbs', { eager: true }),
    './components/hello-world': HelloWorld,
    './components/pretty-color': PrettyColor,
  };

  engineName = 'ember-blog';

  dependencies = {
    services: ['data-store'],
    externalRoutes: ['home'],
  };
}

// loadInitializers() found these by module name. The strict resolver doesn't
// look for initializers, so they're registered here.
Eng.initializer(EmberBlogInitializer);
Eng.instanceInitializer(EmberBlogInstanceInitializer);
