import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { render } from '@ember/test-helpers';
import hbs from 'htmlbars-inline-precompile';
import EmberRouter from '@ember/routing/router';

module(
  'Integration | Component | component-with-link-to-external',
  function (hooks) {
    setupRenderingTest(hooks);

    hooks.beforeEach(function () {
      class Router extends EmberRouter {}
      Router.map(function () {
        this.route('view');
      });
      this.owner.register('router:main', Router);
    });

    // v1 bound `home` on the app instance, which v2 doesn't patch. These stay
    // in the app, where TestComponent and the router above live, and outside an
    // engine v2's LinkToExternal takes a host route name: `application`, where
    // v1's `home` pointed. It's a Glimmer component and takes no positional
    // params, so the curly form passes `route` by name.

    test('component renders with link-to-external [curly braces]', async function (assert) {
      await render(hbs`
        <TestComponent>
          <LinkTo @route="view">Link To</LinkTo>
          {{#link-to-external route="application"}}Link To External{{/link-to-external}}
        </TestComponent>
      `);

      assert.ok(this.element);
    });

    test('component renders with link-to-external [angle brackets]', async function (assert) {
      await render(hbs`
        <TestComponent>
          <LinkTo @route="view">Link To</LinkTo>
          <LinkToExternal @route="application">Link To External</LinkToExternal>
        </TestComponent>
      `);

      assert.ok(this.element);
    });
  },
);
