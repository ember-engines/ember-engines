import Route from '@ember/routing/route';
import { service } from '@ember/service';

export default class ApplicationRoute extends Route {
  @service exampleService;

  model() {
    // Instantiates the service, so the tests can check it gets cleaned up.
    this.exampleService;

    return { name: 'Derek Zoolander' };
  }
}
