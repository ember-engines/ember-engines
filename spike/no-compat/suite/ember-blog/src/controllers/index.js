import Controller from '@ember/controller';
import { service } from '@ember/service';

export default class IndexController extends Controller {
  @service router;

  goToPostWithChinese = () => {
    this.router.transitionTo('post', 1, { queryParams: { lang: 'Chinese' } });
  };
}
