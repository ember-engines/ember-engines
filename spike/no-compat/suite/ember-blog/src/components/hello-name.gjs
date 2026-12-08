import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';

export default class HelloName extends Component {
  @tracked name = this.args.name;

  constructor(owner, args) {
    super(owner, args);
    queueMicrotask(() => {
      this.name = 'Jerry';
    });
  }

  <template>
    <div class="hello-name">
      Hello, {{this.name}}!
    </div>
  </template>
}
