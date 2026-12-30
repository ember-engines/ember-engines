import { on } from '@ember/modifier';
import HelloWorld from '../components/hello-world.gjs';

<template>
  <div class="engine">
    New Route!!

    <p class="routable-hello-world"><HelloWorld /></p>

    <button type="button" {{on "click" @controller.goAway}} class="trigger-transition-to">Go Away!</button>
    <button type="button" {{on "click" @controller.goAwayViaURL}} class="trigger-transition-to-url">Go Away via URL!</button>
  </div>
</template>
