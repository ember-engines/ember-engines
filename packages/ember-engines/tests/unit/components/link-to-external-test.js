import { module, test } from 'qunit';
import { render } from '@ember/test-helpers';
import { setupRenderingTest } from 'ember-qunit';
import hbs from 'htmlbars-inline-precompile';
import LinkToExternal from 'ember-engines/components/link-to-external';

module('Integration | Component | link-to-external', function (hooks) {
  setupRenderingTest(hooks);

  hooks.beforeEach(function () {
    // setup an external route manually
    this.owner._externalRoutes['home'] = 'application';
  });

  test('it renders properly', async function (assert) {
    await render(hbs`<LinkToExternal @route='home'>home</LinkToExternal>`);
    assert.dom('a').containsText('home');
  });

  test('it names the arguments it does not support', function (assert) {
    assert.throws(
      () => new LinkToExternal(this.owner, { route: 'home', tagName: 'li' }),
      /does not support the `@tagName` argument/,
    );
  });

  test('it only takes a list of models', function (assert) {
    const link = new LinkToExternal(this.owner, { route: 'home', models: 1 });

    assert.throws(() => link.href, /`@models` argument .* must be an array/);
  });
});
