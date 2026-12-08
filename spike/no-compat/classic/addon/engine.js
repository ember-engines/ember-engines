import Engine from 'ember-engines/engine';
import loadInitializers from 'ember-load-initializers';
import Resolver from 'ember-resolver';
import compatModules from '@embroider/virtual/compat-modules';
import config from './config/environment';

(globalThis.__engineLoads ??= []).push('classic');

// The shape ember-engines' own fixtures use under Embroider: the resolver and
// initializers read compat's module list instead of the AMD loader.
export default class ClassicEngine extends Engine {
  modulePrefix = config.modulePrefix;
  Resolver = Resolver.withModules(compatModules);
  dependencies = {
    services: ['session'],
    externalRoutes: ['home', 'blog'],
  };
}

loadInitializers(ClassicEngine, config.modulePrefix, compatModules);
