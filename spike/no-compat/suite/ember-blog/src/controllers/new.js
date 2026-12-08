import Controller from '@ember/controller';
import { service } from '@ember/service';

export default class NewController extends Controller {
  @service router;

  goAway = () => {
    this.router.transitionTo('post', 1);
  };

  goAwayViaURL = () => {
    this.router.transitionTo('/post/1');
  };
}
