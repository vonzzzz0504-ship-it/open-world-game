// Browsers refuse to load modules from a page opened straight off the disk. Say so, instead of a
// title that never finishes loading.
if (window.location.protocol === 'file:') {
  document.getElementById('title-step').textContent = 'Please open me through the little server: node tools/serve.ts';
}
