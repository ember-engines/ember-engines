import Service, { service } from '@ember/service';

export default class ExampleService extends Service {
  @service dataStore;

  constructor(owner) {
    super(owner);
    // The host provides the store, so the tests can find this instance on it.
    this.dataStore.__exampleServiceForTesting = this;
  }
}
