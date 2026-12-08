import Controller from '@ember/controller';
import { service } from '@ember/service';

let count = 0;

export default class ApplicationController extends Controller {
  @service exampleService;

  name = `ember-chat-${++count}`;

  constructor(owner) {
    super(owner);
    // Instantiates the service, so the tests can check it gets cleaned up.
    this.exampleService;
  }
}
