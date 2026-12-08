import Engine from 'ember-engines-runtime/engine';

export default class EmberChatEngine extends Engine {
  modules = import.meta.glob('./{components,controllers,services,templates}/**/*.{js,gjs}', {
    eager: true,
  });

  engineName = 'ember-chat';

  dependencies = {
    services: ['store'],
  };
}
