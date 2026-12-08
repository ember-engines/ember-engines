import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { render } from '@ember/test-helpers';
import hbs from 'htmlbars-inline-precompile';
import { setupEngine } from 'ember-engines-runtime/test-support';

module(
  'Integration | Component | engine-resolver-for | hello-name',
  function (hooks) {
    setupRenderingTest(hooks);
    setupEngine(hooks, 'ember-blog');

    test('component renders properly after lookup with engine-resolver-for', async function (assert) {
      await render(hbs`<HelloName></HelloName>`, { owner: this.engine });

      assert.dom().containsText('Hello, Jerry!');
    });

    // v2 has no engineResolverFor(), so its deprecation test is gone.
  },
);
