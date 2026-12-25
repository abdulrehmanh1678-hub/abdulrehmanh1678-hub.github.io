// Theme toggle, project filters and the footer year. No dependencies.
(function () {
  "use strict";
  var root = document.documentElement;

  // Theme
  var toggle = document.querySelector(".theme-toggle");
  function label() {
    var dark = root.dataset.theme === "dark";
    toggle.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
  }
  if (toggle) {
    label();
    toggle.addEventListener("click", function () {
      root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
      try { localStorage.setItem("theme", root.dataset.theme); } catch (e) { /* storage blocked */ }
      label();
    });
  }
  // Follow the system setting until the visitor picks a theme.
  var media = window.matchMedia("(prefers-color-scheme: dark)");
  if (media.addEventListener) {
    media.addEventListener("change", function (e) {
      var saved = null;
      try { saved = localStorage.getItem("theme"); } catch (err) { /* storage blocked */ }
      if (!saved) { root.dataset.theme = e.matches ? "dark" : "light"; if (toggle) label(); }
    });
  }

  // Filters
  var buttons = Array.prototype.slice.call(document.querySelectorAll(".filter"));
  var items = Array.prototype.slice.call(document.querySelectorAll("#featured .card, #others li[data-lang]"));
  var groups = Array.prototype.slice.call(document.querySelectorAll("#featured .group"));
  var empty = document.querySelector(".filter-empty");
  buttons.forEach(function (button) {
    button.addEventListener("click", function () {
      var value = button.dataset.filter;
      buttons.forEach(function (b) { b.setAttribute("aria-pressed", String(b === button)); });
      var shownCards = 0;
      items.forEach(function (item) {
        var show = value === "all" || item.dataset.lang === value;
        item.hidden = !show;
        if (show && item.classList.contains("card")) shownCards++;
      });
      // A heading with nothing under it looks like a mistake.
      groups.forEach(function (group) { group.hidden = !group.querySelector(".card:not([hidden])"); });
      if (empty) empty.hidden = shownCards > 0;
    });
  });

  var year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());
})();
