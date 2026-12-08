import { LinkTo } from '@ember/routing';

<template>
  <h3 class="title">Eager engine</h3>

  <LinkTo @route="index" @current-when="index post" class="current-when-test-link">All Posts</LinkTo>|
  <LinkTo @route="post" @model={{1}}>Post 1</LinkTo>

  {{outlet}}
</template>
