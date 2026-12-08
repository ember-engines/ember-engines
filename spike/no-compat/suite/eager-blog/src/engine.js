import Engine from 'ember-engines-runtime/engine';

class Eng extends Engine {
  modules = import.meta.glob('./templates/**/*.hbs', { eager: true });

  engineName = 'eager-blog';
}

export default Eng;
