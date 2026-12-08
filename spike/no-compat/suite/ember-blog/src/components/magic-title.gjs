import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { on } from '@ember/modifier';

export default class MagicTitle extends Component {
  @tracked title = 'Hello World';

  updateTitle = () => {
    this.title = 'This is Magic';
  };

  <template>
    <h2>{{this.title}}</h2>

    <button type="button" data-test-title-button {{on "click" this.updateTitle}}>
      Update Title
    </button>
  </template>
}
