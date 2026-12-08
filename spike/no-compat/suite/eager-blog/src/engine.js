import Engine from 'ember-engines-runtime/engine';

export default class EagerBlogEngine extends Engine {
  modules = import.meta.glob('./templates/**/*.gjs', { eager: true });

  engineName = 'eager-blog';
}
