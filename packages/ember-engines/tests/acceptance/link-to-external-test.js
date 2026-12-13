/* eslint-disable ember/no-private-routing-service */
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
      `,
    );
    await visit('/');

    assert.dom('[data-test=link]').hasClass('disabled');
    assert.dom('[data-test=custom]').hasClass('off');

    await click('[data-test=link]');

    assert.strictEqual(currentURL(), '/');
  });

  test('replaces the history entry with `@replace`', async function (assert) {
    setupLinks(
      this.owner,
      hbs`<LinkToExternal @route="post" @model={{1}} @replace={{true}} data-test="link">Post</LinkToExternal>`,
    );
    await visit('/');

    const { location } = this.owner.lookup('router:main');
    location.replaceURL = (url) => {
      assert.step(`replace with ${url}`);
      location.setURL(url);
    };
    await click('[data-test=link]');

    assert.strictEqual(currentURL(), '/post/1');
    assert.verifySteps(['replace with /post/1']);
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
      await click(selector, options);
      window.removeEventListener('click', listener);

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

  test('shows that a transition is on its way', async function (assert) {
    let finish;

    this.owner.register(
      'route:post',
      class extends Route {
        model() {
          return new Promise((resolve) => (finish = resolve));
        }
      },
    );
    setupLinks(
      this.owner,
      hbs`
        <LinkToExternal @route="index" data-test="from">Home</LinkToExternal>
        <LinkToExternal @route="post" @model="1" data-test="to">Post</LinkToExternal>
      `,
    );
    await visit('/');

    const transition = this.owner
      .lookup('service:router')
      .transitionTo('/post/1');
    await waitFor('.ember-transitioning-in');

    assert.dom('[data-test=from]').hasClass('ember-transitioning-out');
    assert.dom('[data-test=to]').hasClass('ember-transitioning-in');

    finish({ id: 1 });
    await transition;
    await settled();

    assert.dom('[data-test=from]').doesNotHaveClass('ember-transitioning-out');
    assert.dom('[data-test=to]').doesNotHaveClass('ember-transitioning-in');
    assert.dom('[data-test=to]').hasClass('active');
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

  test('keeps the current route without `@route`', async function (assert) {
    setupLinks(
      this.owner,
      hbs`<LinkToExternal @query={{hash lang="en"}} data-test="link">English</LinkToExternal>`,
    );
    await visit('/post/1');

    assert.dom('[data-test=link]').hasAttribute('href', '/post/1?lang=en');

    await visit('/');

    assert.dom('[data-test=link]').hasAttribute('href', '/?lang=en');
  });

  test('keeps the current route during a loading substate', async function (assert) {
    let finish;

    this.owner.register(
      'route:post',
      class extends Route {
        model() {
          return new Promise((resolve) => (finish = resolve));
        }
      },
    );
    this.owner.register('template:loading', hbs`<p data-test="loading"></p>`);
    setupLinks(
      this.owner,
      hbs`
        <LinkToExternal @query={{hash lang="en"}} data-test="link">English</LinkToExternal>
        {{outlet}}
      `,
    );
    await visit('/');

    const transition = this.owner
      .lookup('service:router')
      .transitionTo('/post/1');
    await waitFor('[data-test=loading]');

    assert.dom('[data-test=link]').hasAttribute('href', '/?lang=en');

    finish({ id: 1 });
    await transition;
    await settled();

    assert.dom('[data-test=link]').hasAttribute('href', '/post/1?lang=en');
  });

  test('keeps the current route in an error substate', async function (assert) {
    this.owner.register(
      'route:post',
      class extends Route {
        model() {
          throw new Error('no post');
        }
      },
    );
    this.owner.register('template:error', hbs`<p data-test="error"></p>`);
    setupLinks(
      this.owner,
      hbs`
        <LinkToExternal @query={{hash lang="en"}} data-test="link">English</LinkToExternal>
        {{outlet}}
      `,
    );
    await visit('/');
    await visit('/post/1');

    assert.dom('[data-test=error]').exists();
    assert.dom('[data-test=link]').hasAttribute('href', '/?lang=en');
  });
});
