import { LinkTo } from '@ember/routing';

<template>
  <h4 class="comments">Comments for {{@model.title}}</h4>

  <LinkTo @route="post" class="back-to-post-link">
    Back to Post
  </LinkTo>
</template>
