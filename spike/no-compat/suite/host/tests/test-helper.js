import Application from '../app/app.js';
import config, { enterTestMode } from '../app/config/environment.js';
import * as QUnit from 'qunit';
import { setup } from 'qunit-dom';
import { start as qunitStart, setupEmberOnerrorValidation } from 'ember-qunit';
import { setApplication } from '@ember/test-helpers';
import setupSinon from 'ember-sinon-qunit';

export function start() {
  enterTestMode();
  setApplication(Application.create(config.APP));
  setup(QUnit.assert);
  setupSinon();
  setupEmberOnerrorValidation();
  qunitStart();
}
