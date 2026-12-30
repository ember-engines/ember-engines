import { module, test } from 'qunit';
import { render } from '@ember/test-helpers';
import { setupRenderingTest } from 'ember-qunit';
import hbs from 'htmlbars-inline-precompile';
import { setupEngine } from 'ember-engines-runtime/test-support';

module('Integration | Component | pretty color', function (hooks) {
  setupRenderingTest(hooks);

  // v1 bound `home` on the app instance, which v2 doesn't patch. These render
  // in ember-blog instead, whose host binds `home` to the same route. v2's
  // LinkToExternal is a Glimmer component and takes no positional params, so
  // the curly form passes `route` by name.
  setupEngine(hooks, 'ember-blog');

  test('it renders properly [curly braces]', async function (assert) {
    await render(hbs`{{#link-to-external route='home'}}home{{/link-to-external}}`, {
      owner: this.engine,
    });
    assert.dom('a').containsText('home');
  });

  test('it renders properly [angle brackets]', async function (assert) {
    await render(hbs`<LinkToExternal @route='home'>home</LinkToExternal>`, {
      owner: this.engine,
    });
    assert.dom('a').containsText('home');
  });
});
