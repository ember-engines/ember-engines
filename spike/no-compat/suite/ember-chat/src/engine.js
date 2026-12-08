import Engine from 'ember-engines-runtime/engine';

class Eng extends Engine {
  modules = {
    ...import.meta.glob('./{components,controllers,services}/**/*.js', { eager: true }),
    ...import.meta.glob('./templates/**/*.hbs', { eager: true }),
  };

  engineName = 'ember-chat';

  dependencies = {
    services: ['store'],
  };
}

export default Eng;
