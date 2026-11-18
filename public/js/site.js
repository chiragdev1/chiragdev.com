// Progressive extras, loaded with defer. Without JS everything still works: the email is a mailto link.

// "you are here": the header link of the section in view gets aria-current="location"
(function () {
  if (!('IntersectionObserver' in window)) return;
  var links = {};
  document.querySelectorAll('.nav a[href^="/#"]').forEach(function (a) {
    links[a.getAttribute('href').slice(2)] = a;
  });
  var sections = Object.keys(links)
    .map(function (id) {
      return document.getElementById(id);
    })
    .filter(Boolean);
  if (!sections.length) return;

  var visible = {};
  var observer = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (e) {
        visible[e.target.id] = e.isIntersecting;
      });
      // the first section in page order that's in the reading band wins
      var current = sections.find(function (s) {
        return visible[s.id];
      });
      Object.keys(links).forEach(function (id) {
        if (current && id === current.id) links[id].setAttribute('aria-current', 'location');
        else links[id].removeAttribute('aria-current');
      });
    },
    // the reading band: below the sticky header, the top 40% of the screen
    { rootMargin: '-80px 0px -60% 0px' }
  );
  sections.forEach(function (s) {
    observer.observe(s);
  });
})();

// copy email
(function () {
  var button = document.querySelector('[data-copy]');
  var status = document.querySelector('[data-copy-status]');
  if (!button || !navigator.clipboard) return;

  var label = button.querySelector('span');
  var timer;
  button.hidden = false;
  button.addEventListener('click', function () {
    navigator.clipboard.writeText(button.getAttribute('data-copy')).then(
      function () {
        label.textContent = 'Copied';
        if (status) status.textContent = 'Email address copied';
        clearTimeout(timer);
        timer = setTimeout(function () {
          label.textContent = 'Copy';
          if (status) status.textContent = '';
        }, 2000);
      },
      function () {
        // clipboard refused (permissions, insecure origin): the mailto link beside it still works
        label.textContent = 'Copy failed';
      }
    );
  });
})();
