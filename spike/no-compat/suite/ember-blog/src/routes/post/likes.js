import Route from '@ember/routing/route';
import { later } from '@ember/runloop';

export default class LikesRoute extends Route {
  model() {
    // A run loop timer, to try to resolve after the autoruns.
    return new Promise((resolve) => later(resolve, 13));
  }
}
