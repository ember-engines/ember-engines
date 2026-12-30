import { module, test } from 'qunit';
import { click, currentURL, settled, visit } from '@ember/test-helpers';
import { setupApplicationTest } from 'ember-qunit';

// Runs after engines-test.js, whose laziness test needs blog not loaded yet.
const loaded = (name) => (globalThis.__engineLoads ?? []).includes(name);

module('Acceptance | v1 and v2 engines in one host', function (hooks) {
  setupApplicationTest(hooks);

  test('the v1 engine is lazy too, and loads on first visit', async function (assert) {
    await visit('/');
    assert.false(loaded('classic'), 'v1 engine not loaded at boot');

    await visit('/classic');
    assert.true(loaded('classic'), 'v1 engine loaded on visit');
    assert.dom('[data-test-classic]').exists();
    assert.dom('[data-test-classic-index-page]').exists();
  });

  test('the v1 engine gets the same host service as the v2 engines', async function (assert) {
    await visit('/classic');
    assert.dom('[data-test-classic-user]').hasText('ada');

    this.owner.lookup('service:session').user = 'grace';
    await settled();
    assert.dom('[data-test-classic-user]').hasText('grace', 'the v1 engine sees the host change');

    await visit('/blog');
    assert.dom('[data-test-blog-user]').hasText('grace', 'and so does the v2 engine');
  });

  test('a v1 engine links into a v2 engine through an external route', async function (assert) {
    await visit('/classic/detail/3');
    assert.dom('[data-test-classic-detail-title]').hasText('Item 3');
    assert.dom('[data-test-classic-blog]').hasAttribute('href', '/blog');

    await click('[data-test-classic-blog]');
    assert.strictEqual(currentURL(), '/blog');
    assert.dom('[data-test-blog]').exists();
  });

  test('a v2 engine and the host link back into the v1 engine', async function (assert) {
    await visit('/blog');
    await click('[data-test-nav-classic]');
    assert.strictEqual(currentURL(), '/classic');

    await click('[data-test-classic-detail]');
    assert.strictEqual(currentURL(), '/classic/detail/3');

    await click('[data-test-classic-home]');
    assert.strictEqual(currentURL(), '/');
    assert.dom('[data-test-home]').exists();
  });
});
