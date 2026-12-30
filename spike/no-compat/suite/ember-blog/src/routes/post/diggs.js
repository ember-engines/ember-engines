import Route from '@ember/routing/route';

export default class DiggsRoute extends Route {
  model() {
    return Promise.reject(new Error('Nope!'));
  }
}
