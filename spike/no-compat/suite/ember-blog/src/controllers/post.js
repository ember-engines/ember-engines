import Controller from '@ember/controller';
import { service } from '@ember/service';
import { tracked } from '@glimmer/tracking';

export default class PostController extends Controller {
  @service router;

  queryParams = ['lang'];
  @tracked lang;

  // Shows that a route name from a property works.
  commentsRoute = 'post.comments';

  @tracked transitionedToExternal = false;
  @tracked transitionedToExternalRoute = false;
  @tracked replacedWithExternal = false;

  goToChineseVersion = () => {
    this.router.transitionTo('post', this.model.id, { queryParams: { lang: 'Chinese' } });
  };

  transitionToHome = async () => {
    await this.router.transitionToExternal('home');
    this.transitionedToExternal = true;
  };

  transitionToHomeFromController = async () => {
    await this.router.transitionToExternal('home');
    this.transitionedToExternalRoute = true;
  };

  replaceWithHome = async () => {
    await this.router.replaceWithExternal('home');
    this.replacedWithExternal = true;
  };
}
