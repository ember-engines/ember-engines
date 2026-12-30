import { hash } from '@ember/helper';
import { on } from '@ember/modifier';
import { LinkTo } from '@ember/routing';

<template>
  <ul>
    <li><LinkTo @route="post" @model={{1}} class="routable-post-1-link">Go to post #1</LinkTo></li>
    <li><button type="button" {{on "click" @controller.goToPostWithChinese}} class="routable-post-1-link-ch">Go to post #1 with Chinese as language programmatically</button></li>
    <li><LinkTo @route="post" @model={{1}} @query={{hash lang="Japanese"}} class="routable-post-1-link-jp"> Go to post #1 with Japanese as language</LinkTo></li>
  </ul>
</template>
