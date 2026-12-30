import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { on } from '@ember/modifier';

export default class HelloWorld extends Component {
  @tracked clickCount = 0;

  onClick = () => {
    this.clickCount++;
  };

  <template>
    <span class="greeting">Hello</span> from {{@name}}!
    <button type="button" class="clicker" {{on "click" this.onClick}}>Clicker</button>
    <span class="click-count">{{this.clickCount}}</span>
  </template>
}
