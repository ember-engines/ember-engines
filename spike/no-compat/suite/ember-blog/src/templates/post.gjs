import { hash } from '@ember/helper';
import { on } from '@ember/modifier';
import { LinkTo } from '@ember/routing';
import LinkToExternal from 'ember-engines-runtime/components/link-to-external';

<template>
  <h3 class="post-title">{{@model.title}}</h3>

  <p class="author">{{@model.user.name}}</p>

  <p class="language">{{@controller.lang}}</p>

  <p>
    <LinkTo @route={{@controller.commentsRoute}} @model={{1}} class="routable-post-comments-link">Comments</LinkTo>
    <LinkTo @route="post.likes" @model={{1}} class="routable-post-likes-link">Likes</LinkTo>
    <LinkTo @route="post.diggs" @model={{1}} class="routable-post-diggs-link">Diggs</LinkTo>
  </p>

  {{outlet}}

  <LinkToExternal @route="home" class="routable-post-home-link">Go home</LinkToExternal>
  <LinkTo @route="index" class="routable-post-blog-home-link">Go to blog home</LinkTo>
  <LinkTo @route="application" class="routable-post-blog-home-link-app">Also goes to blog home</LinkTo>
  <LinkTo @query={{hash lang="Japanese"}} class="routable-post-jp-link">Go to Japanese version</LinkTo>
  <button type="button" {{on "click" @controller.goToChineseVersion}} class="routable-post-ch-link">Go to Chinese version</button>
  <button
    type="button"
    {{on "click" @controller.transitionToHome}}
    class="routable-post-transition-to-home-button {{if @controller.transitionedToExternal 'transitioned-to-external'}}"
  >
    Go home programmatically
  </button>

  <button
    type="button"
    class="routable-post-transition-to-route-home-button {{if @controller.transitionedToExternalRoute 'transitioned-to-external-route'}}"
    {{on "click" @controller.transitionToHomeFromController}}
  >
    Go home by controller
  </button>

  <button
    type="button"
    {{on "click" @controller.replaceWithHome}}
    class="routable-post-replace-with-home-button {{if @controller.replacedWithExternal 'replaced-with-external'}}"
  >
    Also goes home programmatically
  </button>
</template>
