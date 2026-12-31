import { module, test } from 'qunit';
import { setupApplicationTest } from 'ember-qunit';
import {
  click,
  currentURL,
  settled,
  visit,
  waitFor,
} from '@ember/test-helpers';
import Controller from '@ember/controller';
import Route from '@ember/routing/route';
import { hbs } from 'ember-cli-htmlbars';
import { dependencySatisfies, macroCondition } from '@embroider/macros';

module('Acceptance | link-to-external', function (hooks) {
  setupApplicationTest(hooks);

  // Outside an engine `<LinkToExternal>` takes the app's own route names, so the
  // app's template is enough for everything but the external route lookup.
  function setupLinks(owner, template) {
    owner.register('controller:application', class extends Controller {});
    owner.register('template:application', template);

    return owner.lookup('controller:application');
  }

  test('links to the external route of an engine', async function (assert) {
    await visit('/routable-engine-demo/blog/post/1');

    assert.dom('.routable-post-home-link').hasTagName('a');
    assert.dom('.routable-post-home-link').hasAttribute('href', '/');

    await click('.routable-post-home-link');

    assert.strictEqual(currentURL(), '/');
  });

  test('is active on external routes in an engine', async function (assert) {
    await visit('/routable-engine-demo/blog/post/1');

    assert.dom('.routable-post-home-link').hasClass('active');
    assert.dom('.routable-post-home-current-when-link').hasClass('active');
  });

  test('builds the URL from its model, models and query', async function (assert) {
    setupLinks(
      this.owner,
      hbs`
        <LinkToExternal @route="post" @model={{1}} data-test="model">Post</LinkToExternal>
        <LinkToExternal @route="post" @models={{array 2}} data-test="models">Post</LinkToExternal>
        <LinkToExternal @route="post" @model={{3}} @query={{hash lang="en"}} data-test="query">Post</LinkToExternal>
      `,
    );
    await visit('/');

    assert.dom('[data-test=model]').hasAttribute('href', '/post/1');
    assert.dom('[data-test=models]').hasAttribute('href', '/post/2');
    assert.dom('[data-test=query]').hasAttribute('href', '/post/3?lang=en');
  });

  test('builds a URL that its route can read for an array in `@query`', async function (assert) {
    this.owner.register(
      'controller:post',
      class extends Controller {
        queryParams = ['tags'];
        tags = [];
      },
    );
    setupLinks(
      this.owner,
      hbs`<LinkToExternal @route="post" @model={{1}} @query={{hash tags=(array "a" "b")}} data-test="link">Post</LinkToExternal>`,
    );
    await visit('/');
    await visit(
      this.element.querySelector('[data-test=link]').getAttribute('href'),
    );

    assert.deepEqual(this.owner.lookup('controller:post').tags, ['a', 'b']);
  });

  // `urlFor` doesn't call the route's `serializeQueryParam`, so the two URLs
  // differ for a route that has its own.
  test('only uses a custom `serializeQueryParam` when it is clicked', async function (assert) {
    this.owner.register(
      'route:post',
      class extends Route {
        serializeQueryParam(value) {
          return value.join('.');
        }

        deserializeQueryParam(value) {
          return value.split('.');
        }
      },
    );
    this.owner.register(
      'controller:post',
      class extends Controller {
        queryParams = ['tags'];
        tags = [];
      },
    );
    setupLinks(
      this.owner,
      hbs`<LinkToExternal @route="post" @model={{1}} @query={{hash tags=(array "a" "b")}} data-test="link">Post</LinkToExternal>`,
    );
    await visit('/');

    assert
      .dom('[data-test=link]')
      .hasAttribute('href', `/post/1?tags=${encodeURIComponent('["a","b"]')}`);

    await click('[data-test=link]');

    assert.strictEqual(currentURL(), '/post/1?tags=a.b');
    assert.deepEqual(this.owner.lookup('controller:post').tags, ['a', 'b']);
  });

  test('takes the names that query params have in the URL', async function (assert) {
    this.owner.register(
      'controller:post',
      class extends Controller {
        queryParams = [{ page: 'p' }];
        page = 1;
      },
    );
    setupLinks(
      this.owner,
      hbs`<LinkToExternal @route="post" @model={{1}} @query={{hash p=3}} data-test="link">Post</LinkToExternal>`,
    );
    await visit('/');

    assert.dom('[data-test=link]').hasAttribute('href', '/post/1?p=3');

    await click('[data-test=link]');

    assert.strictEqual(currentURL(), '/post/1?p=3');
    assert.strictEqual(this.owner.lookup('controller:post').page, 3);
    assert.dom('[data-test=link]').hasClass('active');
  });

  test('is active on its own route', async function (assert) {
    setupLinks(
      this.owner,
      hbs`
        <LinkToExternal @route="post" @model={{1}} data-test="1">Post</LinkToExternal>
        <LinkToExternal @route="post" @model={{2}} data-test="2">Post</LinkToExternal>
        <LinkToExternal @route="post" @model={{1}} @activeClass="current" data-test="custom">Post</LinkToExternal>
        <LinkToExternal @route="post" @model={{1}} @activeClass={{true}} data-test="default">Post</LinkToExternal>
      `,
    );
    await visit('/');

    assert.dom('[data-test="1"]').doesNotHaveClass('active');

    await click('[data-test="1"]');

    assert.strictEqual(currentURL(), '/post/1');
    assert.dom('[data-test="1"]').hasClass('active');
    assert.dom('[data-test="2"]').doesNotHaveClass('active');
    assert.dom('[data-test=custom]').hasClass('current');
    assert.dom('[data-test=custom]').doesNotHaveClass('active');
    assert.dom('[data-test=default]').hasClass('active');
    assert.dom('[data-test=default]').doesNotHaveClass('true');
  });

  // Since Ember 4.3, `RouterService#isActive` returns `false` for any query params
  // while the URL has an array in it. emberjs/ember.js#21988 fixes that, and then
  // the link should be active on both URLs.
  if (macroCondition(dependencySatisfies('ember-source', '>=4.3.0'))) {
    test('is not active with `@query` while the URL has an array query param', async function (assert) {
      this.owner.register(
        'controller:post',
        class extends Controller {
          queryParams = ['page', 'tags'];
          page = 1;
          tags = [];
        },
      );
      setupLinks(
        this.owner,
        hbs`<LinkToExternal @route="post" @model={{1}} @query={{hash page=3}} data-test="link">Post</LinkToExternal>`,
      );
      await visit('/post/1?page=3');

      assert.dom('[data-test=link]').hasClass('active');

      await visit(`/post/1?page=3&tags=${encodeURIComponent('["a"]')}`);

      assert.dom('[data-test=link]').doesNotHaveClass('active');
    });
  }

  test('is active on the routes in `@current-when`', async function (assert) {
    setupLinks(
      this.owner,
      hbs`
        <LinkToExternal @route="index" @current-when="routeless-engine-demo post" data-test="names">Home</LinkToExternal>
        <LinkToExternal @route="index" @current-when={{true}} data-test="true">Home</LinkToExternal>
        <LinkToExternal @route="post" @model={{1}} @current-when={{false}} data-test="false">Post</LinkToExternal>
      `,
    );
    await visit('/');

    assert.dom('[data-test=names]').doesNotHaveClass('active');

    await visit('/post/1');

    assert.dom('[data-test=names]').hasClass('active');
    assert.dom('[data-test=true]').hasClass('active');
    assert.dom('[data-test=false]').doesNotHaveClass('active');
  });

  test('does nothing until its model is there', async function (assert) {
    const controller = setupLinks(
      this.owner,
      hbs`
        <LinkToExternal @route="post" @model={{this.model}} data-test="link">Post</LinkToExternal>
        <LinkToExternal @route="post" @model={{this.model}} @loadingClass="pending" data-test="custom">Post</LinkToExternal>
      `,
    );
    controller.set('model', null);
    await visit('/');

    assert.dom('[data-test=link]').hasAttribute('href', '#');
    assert.dom('[data-test=link]').hasClass('loading');
    assert.dom('[data-test=custom]').hasClass('pending');

    await click('[data-test=link]');

    assert.strictEqual(currentURL(), '/');

    controller.set('model', 1);
    await settled();

    assert.dom('[data-test=link]').hasAttribute('href', '/post/1');
    assert.dom('[data-test=link]').doesNotHaveClass('loading');
  });

  test('does nothing while it is disabled', async function (assert) {
    setupLinks(
      this.owner,
      hbs`
        <LinkToExternal @route="post" @model={{1}} @disabled={{true}} data-test="link">Post</LinkToExternal>
        <LinkToExternal @route="post" @model={{1}} @disabled={{true}} @disabledClass="off" data-test="custom">Post</LinkToExternal>
        <LinkToExternal @route="post" @model={{1}} data-test="enabled">Post</LinkToExternal>
      `,
    );
    await visit('/');

    assert.dom('[data-test=link]').hasClass('disabled');
    assert.dom('[data-test=custom]').hasClass('off');
    assert.dom('[data-test=link]').hasAria('disabled', 'true');
    assert.dom('[data-test=enabled]').doesNotHaveAria('disabled');

    await click('[data-test=link]');

    assert.strictEqual(currentURL(), '/');
  });

  test('replaces the history entry with `@replace`', async function (assert) {
    setupLinks(
      this.owner,
      hbs`
        <LinkToExternal @route="post" @model={{1}} @replace={{true}} data-test="true">Post</LinkToExternal>
        <LinkToExternal @route="post" @model={{2}} @replace="true" data-test="string">Post</LinkToExternal>
      `,
    );
    await visit('/');

    const { location } = this.owner.lookup('service:router');
    location.replaceURL = (url) => {
      assert.step(`replace with ${url}`);
      location.setURL(url);
    };
    await click('[data-test=true]');
    await click('[data-test=string]');

    assert.strictEqual(currentURL(), '/post/2');
    assert.verifySteps(['replace with /post/1', 'replace with /post/2']);
  });

  test('leaves other kinds of clicks to the browser', async function (assert) {
    setupLinks(
      this.owner,
      hbs`
        <LinkToExternal @route="post" @model={{1}} data-test="link">Post</LinkToExternal>
        <LinkToExternal @route="post" @model={{1}} target="_blank" data-test="blank">Post</LinkToExternal>
        <LinkToExternal @route="post" @model={{1}} target="_self" data-test="self">Post</LinkToExternal>
      `,
    );
    await visit('/');

    // Runs after the link's own handler, and keeps the browser from following
    // the link.
    const isHandled = async (selector, options) => {
      let handled;
      const listener = (event) => {
        handled = event.defaultPrevented;
        event.preventDefault();
      };

      window.addEventListener('click', listener);
      try {
        await click(selector, options);
      } finally {
        window.removeEventListener('click', listener);
      }

      return handled;
    };

    assert.false(await isHandled('[data-test=link]', { ctrlKey: true }));
    assert.false(await isHandled('[data-test=link]', { metaKey: true }));
    assert.false(await isHandled('[data-test=link]', { shiftKey: true }));
    assert.false(await isHandled('[data-test=blank]'));
    assert.strictEqual(currentURL(), '/');

    assert.true(await isHandled('[data-test=self]'));
    assert.strictEqual(currentURL(), '/post/1');
  });

  test('uses the current params for the models it was not given', async function (assert) {
    setupLinks(
      this.owner,
      hbs`<LinkToExternal @route="post" data-test="link">Post</LinkToExternal>`,
    );
    await visit('/post/1');

    assert.dom('[data-test=link]').hasAttribute('href', '/post/1');

    await visit('/post/2');

    assert.dom('[data-test=link]').hasAttribute('href', '/post/2');
  });

  module('in substates', function (hooks) {
    // A post waits for `finish`, or fails if its ID is `missing`.
    let finish;

    hooks.beforeEach(function () {
      this.owner.register(
        'route:post',
        class extends Route {
          model({ id }) {
            if (id === 'missing') {
              throw new Error('no post');
            }

            return new Promise((resolve) => (finish = () => resolve({ id })));
          }
        },
      );
      this.owner.register('template:loading', hbs`<p data-test="loading"></p>`);
      this.owner.register('template:error', hbs`<p data-test="error"></p>`);
    });

    // `start` starts a transition to a post.
    async function showPost(start) {
      const transition = start();
      await waitFor('[data-test=loading]');
      finish();
      await transition;
      await settled();
    }

    // Its `href` uses the params of the current route.
    async function setupCurrentPostLink(owner) {
      const controller = setupLinks(
        owner,
        hbs`
          {{#if this.hasPost}}
            <LinkToExternal @route="post" data-test="link">Post</LinkToExternal>
          {{/if}}
          {{outlet}}
        `,
      );
      await showPost(() => visit('/post/1'));
      controller.set('hasPost', true);
      await settled();
    }

    test('is active once the app has loaded', async function (assert) {
      setupLinks(
        this.owner,
        hbs`
          <LinkToExternal @route="post" @model="1" data-test="link">Post</LinkToExternal>
          {{outlet}}
        `,
      );
      const transition = visit('/post/1');
      await waitFor('[data-test=loading]');

      assert.dom('[data-test=link]').doesNotHaveClass('active');

      finish();
      await transition;

      assert.dom('[data-test=link]').hasClass('active');
    });

    // `visit` changes the URL first, like the browser's back button.
    for (const [name, goTo] of Object.entries({
      transitionTo: (owner, url) =>
        owner.lookup('service:router').transitionTo(url),
      visit: (owner, url) => visit(url),
    })) {
      test(`keeps its URL while a post loads with ${name}`, async function (assert) {
        await setupCurrentPostLink(this.owner);

        assert.dom('[data-test=link]').hasAttribute('href', '/post/1');

        const transition = goTo(this.owner, '/post/2');
        await waitFor('[data-test=loading]');

        assert.dom('[data-test=link]').hasAttribute('href', '/post/1');

        finish();
        await transition;
        await settled();

        assert.dom('[data-test=link]').hasAttribute('href', '/post/2');
      });

      test(`keeps its URL when a post fails with ${name}`, async function (assert) {
        await setupCurrentPostLink(this.owner);
        await goTo(this.owner, '/post/missing');
        await settled();

        assert.dom('[data-test=error]').exists();
        assert.dom('[data-test=link]').hasAttribute('href', '/post/1');
      });
    }
  });
});
