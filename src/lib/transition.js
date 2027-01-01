// Carries the title and picture of one post or case study from page to page. It runs as a plain
// inline script in <head>, before the page is drawn. Without it, or in a browser
// that lacks page transitions, a link is an ordinary page load.
(() => {
  const slugOf = (url) => (new URL(url).pathname.match(/^\/(?:writing|work)\/([^/]+)\/$/) || [])[1];

  // Both pages work out the same post: the one being opened, or the one being left.
  const subject = ({ from, entry, navigationType }) => {
    if (!from || !entry || !entry.url || !from.url) return;
    const back = navigationType === 'traverse' && entry.index < from.index;
    return back ? slugOf(from.url) : slugOf(entry.url) || slugOf(from.url);
  };

  const name = (event, activation) => {
    const transition = event.viewTransition;
    const slug = transition && activation && subject(activation);
    if (!slug) return;
    const own = slugOf(location.href) === slug;
    const scope = document.querySelector(own ? '[data-post-page]' : `[data-post="${CSS.escape(slug)}"]`);
    if (!scope) return;
    const named = [];
    for (const part of ['title', 'cover']) {
      const element = scope.querySelector(`[data-post-${part}]`);
      if (!element) continue;
      element.style.viewTransitionName = `post-${part}`;
      named.push(element);
    }
    const clear = () => named.forEach((e) => e.style.removeProperty('view-transition-name'));
    transition.finished.then(clear, clear);
  };

  addEventListener('pageswap', (event) => name(event, event.activation));
  addEventListener('pagereveal', (event) => name(event, window.navigation && navigation.activation));
})();
