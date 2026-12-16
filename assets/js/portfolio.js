/* ============================================================
   Aman Kumar — portfolio interactions (no dependencies)
   ============================================================ */
(function () {
  "use strict";

  var root = document.documentElement;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  root.classList.add("js");

  /* ---------- footer year ---------- */
  var year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  /* ---------- header: border once scrolled, mobile menu ---------- */
  var header = document.getElementById("header");
  var toggle = document.getElementById("nav-toggle");
  var menu = document.getElementById("nav-menu");

  function setMenu(open) {
    menu.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  }
  if (toggle && menu) {
    toggle.addEventListener("click", function () {
      setMenu(toggle.getAttribute("aria-expanded") !== "true");
    });
    menu.addEventListener("click", function (e) {
      if (e.target.closest("a")) setMenu(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") setMenu(false);
    });
  }

  /* ---------- active nav link ---------- */
  var links = Array.prototype.slice.call(document.querySelectorAll(".nav__link"));
  var sections = links
    .map(function (a) { return document.querySelector(a.getAttribute("href")); })
    .filter(Boolean);

  function markActive() {
    var probe = window.scrollY + window.innerHeight * 0.35;
    var current = null;
    sections.forEach(function (s) { if (s.offsetTop <= probe) current = s; });
    links.forEach(function (a) {
      a.classList.toggle("is-active", !!current && a.getAttribute("href") === "#" + current.id);
    });
  }

  /* ---------- experience rail fills as you read ---------- */
  var timeline = document.getElementById("timeline");
  var jobs = timeline ? Array.prototype.slice.call(timeline.querySelectorAll(".job")) : [];

  function markTimeline() {
    if (!timeline) return;
    var rect = timeline.getBoundingClientRect();
    var mid = window.innerHeight * 0.55;
    var progress = Math.min(1, Math.max(0, (mid - rect.top) / rect.height));
    timeline.style.setProperty("--progress", progress.toFixed(4));
    jobs.forEach(function (job) {
      job.classList.toggle("is-reached", job.getBoundingClientRect().top < mid);
    });
  }

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      header.classList.toggle("is-stuck", window.scrollY > 8);
      markActive();
      markTimeline();
      ticking = false;
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  onScroll();

  /* ---------- project illustrations draw in once ---------- */
  var arts = document.querySelectorAll(".project__art");
  if ("IntersectionObserver" in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-seen");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.35 });
    arts.forEach(function (el) { io.observe(el); });
  } else {
    arts.forEach(function (el) { el.classList.add("is-seen"); });
  }

  /* ---------- simulated Pass@5 run (illustrative only) ---------- */
  var grid = document.getElementById("evalrun-grid");
  var stateEl = document.getElementById("evalrun-state");
  var sumEl = document.getElementById("evalrun-sum");
  var btn = document.getElementById("evalrun-btn");
  var TASKS = 6, K = 5;
  // per-attempt pass chance for each task: some easy, some hard, one near-impossible
  var CHANCE = [0.75, 0.45, 0.3, 0.6, 0.15, 0.04];
  var rows = [], timers = [];

  // small seeded generator so the first run is the same for every visitor
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function buildGrid() {
    for (var t = 0; t < TASKS; t++) {
      var row = document.createElement("div");
      row.className = "evalrun__row";
      var label = document.createElement("span");
      label.className = "evalrun__task";
      label.textContent = "task " + String(t + 1).padStart(2, "0");
      row.appendChild(label);
      var cells = [];
      for (var k = 0; k < K; k++) {
        var cell = document.createElement("span");
        cell.className = "cell";
        row.appendChild(cell);
        cells.push(cell);
      }
      var verdict = document.createElement("span");
      verdict.className = "evalrun__verdict";
      row.appendChild(verdict);
      grid.appendChild(row);
      rows.push({ cells: cells, verdict: verdict });
    }
  }

  function setState(text, cls) {
    stateEl.textContent = text;
    stateEl.className = "evalrun__state mono" + (cls ? " " + cls : "");
  }

  function run(random) {
    timers.forEach(clearTimeout);
    timers = [];
    btn.disabled = true;
    sumEl.innerHTML = "&nbsp;";
    setState("running", "is-running");
    rows.forEach(function (r) {
      r.cells.forEach(function (c) { c.className = "cell"; });
      r.verdict.className = "evalrun__verdict";
      r.verdict.textContent = "";
    });

    var outcomes = rows.map(function (_, t) {
      var a = [];
      for (var k = 0; k < K; k++) a.push(random() < CHANCE[t]);
      return a;
    });
    var step = reduceMotion ? 0 : 68;
    var at = reduceMotion ? 0 : 500;

    rows.forEach(function (r, t) {
      r.cells.forEach(function (cell, k) {
        timers.push(setTimeout(function () { cell.classList.add("is-live"); }, at));
        at += step;
        timers.push(setTimeout(function () {
          cell.classList.remove("is-live");
          cell.classList.add(outcomes[t][k] ? "is-pass" : "is-fail");
        }, at));
      });
      timers.push(setTimeout(function () {
        var solved = outcomes[t].some(Boolean);
        r.verdict.textContent = solved ? "solved" : "unsolved";
        r.verdict.classList.add("is-on", solved ? "is-solved" : "is-unsolved");
      }, at + 40));
      at += step;
    });

    timers.push(setTimeout(function () {
      var atK = outcomes.filter(function (a) { return a.some(Boolean); }).length;
      var at1 = outcomes.filter(function (a) { return a[0]; }).length;
      sumEl.textContent = "pass@5 " + atK + "/" + TASKS + "   pass@1 " + at1 + "/" + TASKS;
      setState("complete", "is-done");
      btn.disabled = false;
    }, at + 120));
  }

  if (grid && btn) {
    buildGrid();
    btn.addEventListener("click", function () { run(Math.random); });
  }

  /* ---------- one orchestrated load moment ---------- */
  requestAnimationFrame(function () {
    root.classList.add("is-ready");
    if (grid && btn) run(rng(7));
  });
})();
