export default function () {
  this.route('post', { path: '/post/:id' });
  this.mount('comments');
}
