import { module, test } from 'qunit';
import { settled, visit } from '@ember/test-helpers';
import { setupApplicationTest } from 'ember-qunit';
import Engine from 'ember-engines-runtime/engine';

// Engines registered by these tests, with the host's side of their contracts.
const contracts = {
  'needs-service': { dependencies: { services: ['session'] } },
  'needs-route': { dependencies: {} },
  'missing-host-service': { dependencies: { services: [{ session: 'no-such-service' }] } },
};

function engineNamed(engineName, dependencies) {
  return class extends Engine {
    modules = {};
    engineName = engineName;
    dependencies = dependencies;
  };
}

module('Integration | engine runtime', function (hooks) {
  setupApplicationTest(hooks);

  hooks.beforeEach(function () {
    Object.assign(this.owner.base.engines, contracts);
  });

  hooks.afterEach(function () {
    for (let name of Object.keys(contracts)) delete this.owner.base.engines[name];
  });

  function build(owner, name, dependencies) {
    owner.register(`engine:${name}`, engineNamed(name, dependencies));
    return owner.buildChildEngineInstance(name);
  }

  test('an engine that needs nothing boots without an entry in the parent', async function (assert) {
    let engine = build(this.owner, 'needs-nothing');
    await engine.boot();

    assert.false('needs-nothing' in this.owner.base.engines, 'the parent has no contract for it');
    assert.ok(engine.lookup('service:router'), 'the instance was wired');
  });

  test('a service the parent does not provide fails the boot, with nothing registered', function (assert) {
    let engine = build(this.owner, 'needs-service', { services: ['session', 'cart'] });

    assert.throws(() => engine.boot(), /Engine 'needs-service' requires service 'cart'/);
    assert.false(engine.hasRegistration('service:session'), 'the provided service was not registered either');
  });

  test('an external route the parent does not map fails the boot', function (assert) {
    let engine = build(this.owner, 'needs-route', { externalRoutes: ['home'] });

    assert.throws(() => engine.boot(), /Engine 'needs-route' requires external route 'home'/);
  });

  test('a service the parent maps but does not have fails the boot', function (assert) {
    // With v1 ember-engines installed (the compat host), its patched
    // buildChildEngineInstance asserts first, in development.
    assert.throws(
      () => build(this.owner, 'missing-host-service', { services: ['session'] }).boot(),
      /no-such-service/,
    );
  });

  test('a failed boot is final', function (assert) {
    let engine = build(this.owner, 'needs-route', { externalRoutes: ['home'] });
    let failure;
    try {
      engine.boot();
    } catch (error) {
      failure = error;
    }

    assert.throws(() => engine.boot(), (error) => error === failure, 'the same error again');
    assert.false(engine.hasRegistration('service:router'), 'the instance was never wired');
  });

  test("an engine's route listeners are removed when the engine is destroyed", async function (assert) {
    await visit('/');
    let engine = this.owner.buildChildEngineInstance('widget');
    await engine.boot();

    let router = engine.lookup('service:router');
    let engineCalls = 0;
    let onceCalls = 0;
    let hostCalls = 0;
    router.on('routeDidChange', () => engineCalls++);
    router.one('routeDidChange', () => onceCalls++);
    this.owner.lookup('service:router').on('routeDidChange', () => hostCalls++);

    await visit('/account');
    assert.true(engineCalls > 0, 'the engine hears route changes');
    assert.strictEqual(onceCalls, 1, 'once');
    assert.true(router.has('routeDidChange'));

    engine.destroy();
    await settled();
    let before = { engineCalls, hostCalls };

    await visit('/');
    assert.strictEqual(engineCalls, before.engineCalls, 'not after the engine is destroyed');
    assert.strictEqual(onceCalls, 1, 'nor the one-off listener');
    assert.true(hostCalls > before.hostCalls, "the host's own listeners stay");
  });
});
