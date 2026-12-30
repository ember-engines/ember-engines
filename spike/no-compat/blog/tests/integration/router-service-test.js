import { module, test } from 'qunit';
import Service from '@ember/service';
import { associateDestroyableChild } from '@ember/destroyable';
import { setupTest } from 'ember-qunit';
import Engine from 'ember-engines-runtime/engine';
import { loadEngine, setupEngine } from 'ember-engines-runtime/test-support';
import EngineRouterService from 'ember-engines-runtime/services/router';

module('Integration | engine router service', function (hooks) {
  setupTest(hooks);
  setupEngine(hooks, 'blog');

  hooks.beforeEach(function () {
    this.router = this.engine.lookup('service:router');
    this.host = this.owner.lookup('service:router');
  });

  test('the base class registers it on the engine', function (assert) {
    assert.true(this.router instanceof EngineRouterService);
    assert.strictEqual(this.router.externalRouter, this.host);
  });

  test('it names routes inside the engine and external routes through the binding', function (assert) {
    assert.strictEqual(this.router.urlFor('post', 1), '/blog/post/1');
    assert.strictEqual(this.router.urlForExternal('item', 42), '/items/42');
  });

  test('transitions name routes inside the engine and pass URLs and models-only calls through', function (assert) {
    let calls = [];
    this.host.transitionTo = (...args) => calls.push(['transitionTo', ...args]);
    this.host.replaceWith = (...args) => calls.push(['replaceWith', ...args]);
    this.host.isActive = (...args) => (calls.push(['isActive', ...args]), true);

    this.router.transitionTo('post', 1);
    this.router.transitionTo('application');
    this.router.transitionTo('/somewhere', 'ignored');
    this.router.replaceWith({ queryParams: { page: 2 } });
    this.router.transitionToExternal('item', 42);
    this.router.isActive('post');

    assert.deepEqual(calls, [
      ['transitionTo', 'blog.post', 1],
      ['transitionTo', 'blog'],
      ['transitionTo', '/somewhere'],
      ['replaceWith', { queryParams: { page: 2 } }],
      ['transitionTo', 'item', 42],
      ['isActive', 'blog.post'],
    ]);
  });

  test('currentRouteName is relative to the mount point, and null before the host transitions', function (assert) {
    assert.strictEqual(this.router.currentRouteName, null);

    Object.defineProperty(this.host, 'currentRouteName', { value: 'blog', configurable: true });
    assert.strictEqual(this.router.currentRouteName, 'application');

    Object.defineProperty(this.host, 'currentRouteName', { value: 'blog.post', configurable: true });
    assert.strictEqual(this.router.currentRouteName, 'post');
  });

  test('currentRouteName is null on a route outside the engine', function (assert) {
    Object.defineProperty(this.host, 'currentRouteName', { value: 'items', configurable: true });
    assert.strictEqual(this.router.currentRouteName, null);

    // Share the mount point's prefix, but aren't inside it: another route, and
    // the host's substates for entering the engine.
    for (let value of ['blog-admin.index', 'blog_loading', 'blog_error']) {
      Object.defineProperty(this.host, 'currentRouteName', { value, configurable: true });
      assert.strictEqual(this.router.currentRouteName, null, value);
    }
  });

  test('a routeless instance has no current route and no routes to name', async function (assert) {
    // What `{{mount}}` builds: no mount point.
    let engine = this.owner.buildChildEngineInstance('blog');
    associateDestroyableChild(this.owner, engine);
    await engine.boot();
    let router = engine.lookup('service:router');

    Object.defineProperty(this.host, 'currentRouteName', { value: 'blog.post', configurable: true });
    assert.strictEqual(router.currentRouteName, null);
    assert.throws(() => router.urlFor('post'), /A routeless engine has no routes of its own/);
  });

  test("the host's route events reach the engine's listeners in Evented's forms", function (assert) {
    let target = {
      calls: 0,
      handle() {
        this.calls++;
      },
    };
    let calls = [];
    let fn = function (transition) {
      calls.push([this, transition]);
    };

    this.router.on('routeDidChange', target, 'handle');
    this.router.on('routeDidChange', fn);
    this.router.on('routeDidChange', fn);
    assert.true(this.router.has('routeDidChange'));

    this.host.trigger('routeDidChange', 'a transition');
    assert.strictEqual(target.calls, 1, 'a target and a method name');
    assert.deepEqual(calls, [[this.router, 'a transition']], 'a function, added twice, called once with the service as `this`');

    this.router.off('routeDidChange', target, 'handle');
    this.router.off('routeDidChange', fn);
    assert.false(this.router.has('routeDidChange'));

    this.host.trigger('routeDidChange', 'another');
    assert.strictEqual(target.calls, 1);
    assert.strictEqual(calls.length, 1);
  });

  test('a one-off listener runs once, and a listener needs something to call', function (assert) {
    let calls = 0;
    this.router.one('routeWillChange', () => calls++);

    this.host.trigger('routeWillChange');
    this.host.trigger('routeWillChange');

    assert.strictEqual(calls, 1);
    assert.false(this.router.has('routeWillChange'));
    assert.throws(() => this.router.on('routeDidChange'), /needs a function or a method name/);
  });
});

module('Integration | engine router service | opting out', function (hooks) {
  setupTest(hooks);

  class OwnRouter extends Service {}

  hooks.beforeEach(function () {
    this.owner.register(
      'engine:with-host-router',
      class extends Engine {
        engineName = 'with-host-router';
        dependencies = { services: ['router'] };
        modules = {};
      },
    );
    this.owner.register(
      'engine:with-own-router',
      class extends Engine {
        engineName = 'with-own-router';
        modules = { './services/router': { default: OwnRouter } };
      },
    );
    let { engines } = this.owner.base;
    engines['with-host-router'] = { dependencies: { services: ['router'] } };
    engines['with-own-router'] = { dependencies: {} };
  });

  hooks.afterEach(function () {
    delete this.owner.base.engines['with-host-router'];
    delete this.owner.base.engines['with-own-router'];
  });

  test("an engine that takes the host's router keeps it", async function (assert) {
    let engine = await loadEngine('with-host-router');
    assert.strictEqual(engine.lookup('service:router'), this.owner.lookup('service:router'));
  });

  test('an engine that ships a router service keeps it', async function (assert) {
    let engine = await loadEngine('with-own-router');
    assert.true(engine.lookup('service:router') instanceof OwnRouter);
  });
});
