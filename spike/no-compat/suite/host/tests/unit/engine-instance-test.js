import Application from '@ember/application';
import { run } from '@ember/runloop';
import Engine from 'ember-engines-runtime/engine';
import { module, test } from 'qunit';
import * as StoreService from '../../app/services/store.js';

let App, app, appInstance;

module('Unit | EngineInstance', function (hooks) {
  hooks.beforeEach(function () {
    // v2 has no initializer to run, and the strict resolver replaces
    // ember-resolver: `modules` instead of Resolver and modulePrefix. v1's
    // resolver found the dummy app's store service; here it's listed.
    App = class EmberApp extends Application {
      modules = { './services/store': StoreService };
      router = null;
      autoboot = false;
    };

    run(function () {
      app = App.create();
    });
  });

  hooks.afterEach(function () {
    if (appInstance) {
      run(appInstance, 'destroy');
    }

    if (app) {
      run(app, 'destroy');
    }
  });

  test('it can build a child engine instance without parent dependencies defined', function (assert) {
    class BlogEngine extends Engine {
      modules = {};
      engineName = 'blog';
      router = null;
      dependencies = Object.freeze({});
    }

    app.engines = undefined;

    app.register('engine:blog', BlogEngine);

    let appInstance = app.buildInstance();
    appInstance.setupRegistry();

    let blogEngineInstance = appInstance.buildChildEngineInstance('blog');

    assert.ok(blogEngineInstance);

    return blogEngineInstance.boot();
  });

  test('it can build a child engine instance with no dependencies', function (assert) {
    class BlogEngine extends Engine {
      modules = {};
      engineName = 'blog';
      router = null;
    }

    app.register('engine:blog', BlogEngine);

    let appInstance = app.buildInstance();
    appInstance.setupRegistry();

    let blogEngineInstance = appInstance.buildChildEngineInstance('blog');

    assert.ok(blogEngineInstance);

    return blogEngineInstance.boot();
  });

  test('it can build a child engine instance with dependencies', function (assert) {
    assert.expect(2);

    class BlogEngine extends Engine {
      modules = {};
      engineName = 'blog';
      router = null;
      dependencies = Object.freeze({
        services: ['store'],
      });
    }

    app.engines = {
      blog: {
        dependencies: {
          services: ['store'],
        },
      },
    };

    app.register('engine:blog', BlogEngine);

    let appInstance = app.buildInstance();
    appInstance.setupRegistry();

    let blogEngineInstance = appInstance.buildChildEngineInstance('blog');

    assert.ok(blogEngineInstance);

    return blogEngineInstance.boot().then(() => {
      assert.strictEqual(
        blogEngineInstance.lookup('service:store'),
        appInstance.lookup('service:store'),
        'services are identical',
      );
    });
  });

  // v1 deprecated this. v2 accepts it without a deprecation: an engine that
  // asks for `router` gets the host's instead of its own engine router.
  test('it takes the `router` service from the host when asked to', function (assert) {
    assert.expect(2);

    class BlogEngine extends Engine {
      modules = {};
      engineName = 'blog';
      router = null;
      dependencies = Object.freeze({
        services: ['router'],
      });
    }

    app.engines = {
      blog: {
        dependencies: {
          services: ['router'],
        },
      },
    };

    app.register('engine:blog', BlogEngine);

    let appInstance = app.buildInstance();
    appInstance.setupRegistry();

    let blogEngineInstance = appInstance.buildChildEngineInstance('blog');

    assert.ok(blogEngineInstance);

    return blogEngineInstance.boot().then(() => {
      assert.strictEqual(
        blogEngineInstance.lookup('service:router'),
        appInstance.lookup('service:router'),
        'the engine has the host router service',
      );
    });
  });

  test('it can build a child engine instance with dependencies that are aliased', function (assert) {
    assert.expect(2);

    class BlogEngine extends Engine {
      modules = {};
      engineName = 'blog';
      router = null;
      dependencies = Object.freeze({
        services: [
          'data-store', // NOTE: Blog engine uses alias to 'store'
        ],
      });
    }

    app.engines = {
      blog: {
        dependencies: {
          services: [
            { 'data-store': 'store' }, // NOTE: Main engine provides alias
          ],
        },
      },
    };

    app.register('engine:blog', BlogEngine);

    let appInstance = app.buildInstance();
    appInstance.setupRegistry();

    let blogEngineInstance = appInstance.buildChildEngineInstance('blog');

    assert.ok(blogEngineInstance);

    return blogEngineInstance.boot().then(() => {
      assert.strictEqual(
        blogEngineInstance.lookup('service:data-store'),
        appInstance.lookup('service:store'),
        'aliased services are identical',
      );
    });
  });
});
