import buildRoutes from 'ember-engines/routes';

export default buildRoutes(function () {
  this.route('detail', { path: '/detail/:id' });
});
