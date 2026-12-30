import Route from '@ember/routing/route';

export default class DetailRoute extends Route {
  model({ id }) {
    return { id };
  }
}
