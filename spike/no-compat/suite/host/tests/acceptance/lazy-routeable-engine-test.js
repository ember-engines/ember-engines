/* eslint-disable ember/no-classic-classes */
/* eslint-disable ember/no-actions-hash */

import Route from '@ember/routing/route';
import { module, test } from 'qunit';
import { setupOnerror, click, currentURL, visit } from '@ember/test-helpers';
import { setupApplicationTest } from 'ember-qunit';
import { setupEngineLoads } from '../helpers/engine-loads.js';

// v1 ran seven of these tests only in classic builds (@classiconly), against
// ember-asset-loader: three asset URLs per load, BundleLoadError and
// AssetLoadError. Here they record each engine's one dynamic import instead, so
// each check of the three URLs is one check of `loadEvents`, and a failed load
// rejects with whatever the import rejected with.
module('Acceptance | lazy routable engine', function (hooks) {
  setupApplicationTest(hooks);
  setupEngineLoads(hooks);

  function verifyInitialBlogRoute(assert, loadEvents, element) {
    assert.deepEqual(loadEvents, ['ember-blog'], 'loaded the engine once');

    assert.equal(currentURL(), '/routable-engine-demo/blog/new');

    assert.equal(
      element.querySelector('.routable-hello-world').textContent.trim(),
      'Hello, world!',
    );
    assert.equal(
      element.querySelector('.hello-name').textContent.trim(),
      'Hello, Jerry!',
      'Re-rendered hello-name component correctly',
    );
  }

  test('it should pause to load JS and CSS assets on deep link into a lazy Engine', async function (assert) {
    assert.expect(4);

    await visit('/routable-engine-demo/blog/new');

    verifyInitialBlogRoute(assert, this.loadEvents, this.element);
  });

  test('it should pause to load JS and CSS assets if previous deep link into a lazy Engine has failed', async function (assert) {
    assert.expect(6);

    const loadError = new Error('rejected');

    // ensure that the global rejection handler isn't hit
    // this is reset automatically by @ember/test-helpers
    setupOnerror((error) => {
      assert.strictEqual(error, loadError);
    });

    try {
      this.engineLoads.error = loadError;

      await assert.rejects(
        visit('/routable-engine-demo/blog/new'),
        'The engine failed to load.',
      );
    } finally {
      this.engineLoads.error = undefined;
    }

    await visit('/routable-engine-demo/blog/new');

    verifyInitialBlogRoute(assert, this.loadEvents, this.element);
  });

  test('it should pause to load JS and CSS assets on an initial transition into a lazy Engine', async function (assert) {
    assert.expect(4);

    await visit('/routable-engine-demo');
    await click('.blog-new');

    verifyInitialBlogRoute(assert, this.loadEvents, this.element);
  });

  test('it should pause to load JS and CSS assets if previous transition into a lazy Engine has failed', async function (assert) {
    assert.expect(6);

    const loadError = new Error('rejected');
    let didError = false;

    // v1 replaced the module with AMD define().
    this.owner.register(
      'route:application',
      Route.extend({
        actions: {
          error() {},
        },
      }),
    );

    setupOnerror((error) => {
      didError = true;
      // expect only the load error
      if (error !== loadError) {
        // eslint-disable-next-line qunit/no-conditional-assertions
        assert.ok(false, 'unexpected bundle error');
      }
    });

    await visit('/routable-engine-demo');

    this.engineLoads.error = loadError;

    assert.notOk(didError, 'expected no global error yet');
    await click('.blog-new');
    assert.ok(didError, 'expected global error');

    this.engineLoads.error = undefined;

    await click('.blog-new');

    verifyInitialBlogRoute(assert, this.loadEvents, this.element);
  });

  test('it should not pause to load assets on subsequent transitions into a lazy Engine', async function (assert) {
    assert.expect(7);

    await visit('/routable-engine-demo/blog/new');

    verifyInitialBlogRoute(assert, this.loadEvents, this.element);

    await click('.routeable-engine');

    assert.strictEqual(currentURL(), '/routable-engine-demo');

    await click('.blog-new');

    assert.strictEqual(
      this.loadEvents.length,
      1,
      'did not load additional assets',
    );
    assert.strictEqual(currentURL(), '/routable-engine-demo/blog/new');
  });

  test('it should not pause to load assets on transition to a loaded, but not initialized instance of a lazy Engine (e.g., Engine mounted more than once)', async function (assert) {
    assert.expect(7);

    await visit('/routable-engine-demo/blog/new');

    verifyInitialBlogRoute(assert, this.loadEvents, this.element);

    await click('.routeable-engine');

    assert.strictEqual(currentURL(), '/routable-engine-demo');

    await click('.ember-blog-new');

    assert.strictEqual(
      this.loadEvents.length,
      1,
      'did not load additional assets',
    );
    assert.strictEqual(currentURL(), '/routable-engine-demo/ember-blog/new');
  });

  test('it should not pause to load assets on deep link into an eager Engine', async function (assert) {
    await visit('/routable-engine-demo/eager-blog');

    assert.strictEqual(this.loadEvents.length, 0, 'no load events occured');
    assert.strictEqual(currentURL(), '/routable-engine-demo/eager-blog');
  });

  test('it should not pause to load assets on transition into an eager Engine', async function (assert) {
    await visit('/routable-engine-demo');
    await click('.eager-blog');

    assert.strictEqual(this.loadEvents.length, 0, 'no load events occured');
    assert.strictEqual(currentURL(), '/routable-engine-demo/eager-blog');
  });

  test('it should bubble the bundle error to the application', async function (assert) {
    assert.expect(3);

    const loadError = new Error('rejected');
    this.engineLoads.error = loadError;

    let routeDidError = false;
    let routeError;
    //TODO refactor form actions
    this.owner.register(
      'route:application',
      Route.extend({
        actions: {
          error(error) {
            routeDidError = true;
            routeError = error;
          },
        },
      }),
    );

    // ensure that the global rejection handler isn't hit
    // this is reset automatically by @ember/test-helpers
    setupOnerror((error) => {
      assert.strictEqual(error, loadError, 'the error the load rejected with');

      assert.ok(
        routeDidError,
        'expected dummy/routes/application actions.error to have been invoked',
      );
      assert.strictEqual(
        error,
        routeError,
        'expected dummy/routes/application actions.error to have the same argument as the visit rejects with',
      );
    });

    // does not reject because the setupOnerror above doesn't re-throw
    await visit('/routable-engine-demo/blog/new');
  });
});
