import { precompileTemplate } from '@ember/template-compilation';
import SpanishGreeting from 'common-components/components/spanish-greeting';
import HelloWorld from '../components/hello-world.gjs';

// Before Ember 7.5, {{mount}} needs a routeless engine's application template
// to be a template, not a component (emberjs/ember.js#21807). So this one stays
// a strict-mode template until 7.5 is the oldest supported version.
export default precompileTemplate(
  `<div class="engine">
  Engine: {{this.name}}

  <div class="hello"><HelloWorld @name={{this.name}} /></div>

  <div class="hola"><SpanishGreeting @name={{this.name}} /></div>
</div>`,
  { strictMode: true, scope: () => ({ HelloWorld, SpanishGreeting }) }
);
