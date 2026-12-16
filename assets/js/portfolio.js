/* ============================================================
   Aman Kumar — portfolio interactions
   GSAP + ScrollTrigger for choreography, Lenis for smooth scroll,
   and a scroll-driven Three.js scene (assets/js/scene.min.js).
   Everything degrades to a readable static page.
   ============================================================ */
(function () {
  "use strict";

  var root = document.documentElement;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var hasGsap = !!(window.gsap && window.ScrollTrigger);
  var animate = hasGsap && !reduceMotion;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  root.classList.add("js");
  if (!animate) root.classList.remove("anim");

  var year = $("#year");
  if (year) year.textContent = new Date().getFullYear();

  /* ---------- smooth scroll ---------- */
  var lenis = null;
  if (animate) {
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true });   // the address bar showing or hiding must not re-run layouts
    if (window.Lenis && finePointer) {
      lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 1 });
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
      gsap.ticker.lagSmoothing(0);
    }
  }
  function scrollToTarget(hash) {
    var el = hash && hash.length > 1 && $(hash);
    if (!el) return false;
    if (lenis) lenis.scrollTo(el, { offset: -70, duration: 1.2 });
    else el.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
    return true;
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest('a[href^="#"]');
    if (a && scrollToTarget(a.getAttribute("href"))) { e.preventDefault(); history.replaceState(null, "", a.getAttribute("href")); }
  });

  /* ---------- header and mobile menu ---------- */
  var header = $("#header"), toggle = $("#nav-toggle"), menu = $("#nav-menu");
  function setMenu(open) {
    menu.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    document.body.style.overflow = open ? "hidden" : "";
    if (lenis) open ? lenis.stop() : lenis.start();
  }
  toggle.addEventListener("click", function () { setMenu(toggle.getAttribute("aria-expanded") !== "true"); });
  menu.addEventListener("click", function (e) { if (e.target.closest("a")) setMenu(false); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") setMenu(false); });

  var links = $$(".nav__link");
  var linkSections = links.map(function (a) { return $(a.getAttribute("href")); });

  /* ---------- experience: highlight metrics, collapse long roles ---------- */
  var METRIC = /(\d+(?:\.\d+)?%|\b\d+\+|\b97\/100\b|\b54 automated tests\b|\b27 lint checks\b)/g;
  $$(".job__body li").forEach(function (li) {
    li.innerHTML = li.innerHTML.replace(METRIC, '<strong class="metric">$1</strong>');
  });
  $$(".job__body").forEach(function (body, n) {
    var items = $$("li", body);
    if (items.length <= 4) return;
    var list = $("ul", body);
    list.id = "job-list-" + n;
    var extra = items.slice(4);
    extra.forEach(function (li) { li.hidden = true; });
    var btn = document.createElement("button");
    btn.type = "button"; btn.className = "job__more";
    btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", list.id);
    var label = document.createElement("span");
    label.textContent = "Show " + extra.length + " more";
    btn.appendChild(label);
    btn.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>');
    btn.addEventListener("click", function () {
      var open = btn.getAttribute("aria-expanded") !== "true";
      btn.setAttribute("aria-expanded", String(open));
      label.textContent = open ? "Show fewer" : "Show " + extra.length + " more";
      extra.forEach(function (li, i) {
        li.hidden = !open;
        if (open && animate) gsap.from(li, { opacity: 0, y: 12, duration: 0.5, delay: i * 0.05, ease: "power3.out" });
      });
      if (hasGsap) ScrollTrigger.refresh();
    });
    body.appendChild(btn);
  });

  /* ---------- simulated Pass@5 run (illustrative only) ---------- */
  var grid = $("#evalrun-grid"), stateEl = $("#evalrun-state"), sumEl = $("#evalrun-sum"), runBtn = $("#evalrun-btn");
  var TASKS = 6, K = 5, CHANCE = [0.75, 0.45, 0.3, 0.6, 0.15, 0.04], rows = [], timers = [];
  function seeded(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function buildGrid() {
    for (var t = 0; t < TASKS; t++) {
      var row = document.createElement("div"); row.className = "evalrun__row";
      var label = document.createElement("span"); label.className = "evalrun__task";
      label.textContent = "task " + String(t + 1).padStart(2, "0"); row.appendChild(label);
      var cells = [];
      for (var k = 0; k < K; k++) { var c = document.createElement("span"); c.className = "cell"; row.appendChild(c); cells.push(c); }
      var verdict = document.createElement("span"); verdict.className = "evalrun__verdict"; row.appendChild(verdict);
      grid.appendChild(row); rows.push({ cells: cells, verdict: verdict });
    }
  }
  function setState(text, cls) { stateEl.textContent = text; stateEl.className = "evalrun__state mono" + (cls ? " " + cls : ""); }
  function runEval(random) {
    timers.forEach(clearTimeout); timers = [];
    runBtn.disabled = true; sumEl.innerHTML = "&nbsp;"; setState("running", "is-running");
    rows.forEach(function (r) { r.cells.forEach(function (c) { c.className = "cell"; }); r.verdict.className = "evalrun__verdict"; r.verdict.textContent = ""; });
    var outcomes = rows.map(function (_, t) { var a = []; for (var k = 0; k < K; k++) a.push(random() < CHANCE[t]); return a; });
    var step = reduceMotion ? 0 : 68, at = reduceMotion ? 0 : 350;
    rows.forEach(function (r, t) {
      r.cells.forEach(function (cell, k) {
        timers.push(setTimeout(function () { cell.classList.add("is-live"); }, at));
        at += step;
        timers.push(setTimeout(function () { cell.classList.remove("is-live"); cell.classList.add(outcomes[t][k] ? "is-pass" : "is-fail"); }, at));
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
      setState("complete", "is-done"); runBtn.disabled = false;
    }, at + 120));
  }
  var evalStarted = false;
  function startEvalOnce() { if (!evalStarted) { evalStarted = true; runEval(seeded(7)); } }
  if (grid && runBtn) {
    buildGrid();
    runBtn.addEventListener("click", function () { evalStarted = true; runEval(Math.random); });
    if (!animate) {
      if ("IntersectionObserver" in window) {
        var eo = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { startEvalOnce(); eo.disconnect(); } }, { threshold: 0.4 });
        eo.observe(grid);
      } else startEvalOnce();
    }
  }

  /* ---------- interactive GitHub terminal ---------- */
  (function () {
    var out = $("#term-out"), form = $("#term-form"), input = $("#term-input"), body = $("#term-body");
    if (!out || !form) return;
    var GH = "https://github.com/Amanastel/";
    var TOPICS = {
      agents: { title: "LangGraph and LangChain agent builds", repos: [
        ["langgraph_calendar-agent", "Multi-agent calendar automation: an orchestrator classifies intent and routes to scheduler and reschedule agents.", "Python, LangGraph, LangChain, FastAPI"],
        ["multi_agent_supervisor", "A supervisor agent that routes requests across specialized agents behind a FastAPI server.", "Python, LangGraph, LangChain, FastAPI"],
      ] },
      mcp: { title: "MCP servers and tool integrations", repos: [
        ["adk-mcp-orchestrator", "A Google ADK agent orchestrating tools exposed by a custom FastMCP server.", "Python, Google ADK, FastMCP"],
        ["mcplangchain", "MCP math and weather servers with a LangChain client.", "Python, MCP, LangChain"],
      ] },
      backend: { title: "Spring Boot and FastAPI services", repos: [
        ["Hotel-Management-Microservices", "Hotel management microservices with a service registry, config server, API gateway, and OAuth 2.0.", "Java, Spring Boot, Spring Cloud"],
        ["langgraph_calendar-agent", "The FastAPI service layer behind the calendar agents.", "Python, FastAPI"],
      ] },
      eval: { title: "benchmark tasks and evaluation scripts", repos: [
        ["ai-task-benchmark-pipeline", "Turns any Python repository into a pinned container, a knowledge layer, and validated benchmark tasks for coding agents.", "Python, Docker, mutation testing"],
        ["eval-task-sample", "One evaluation task with a written spec and a deterministic, mutation-tested verifier.", "Python, Docker"],
      ] },
    };
    var ALIAS = { agent: "agents", evals: "eval", evaluation: "eval", benchmark: "eval", benchmarks: "eval", server: "mcp", servers: "mcp", api: "backend", services: "backend" };
    function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
    function line(text, cls) { return el("p", "term__line" + (cls ? " " + cls : ""), text); }
    function link(href, text) { var a = el("a", null, text); a.href = href; a.target = "_blank"; a.rel = "noopener"; return a; }
    function repoList(key) {
      var t = TOPICS[key], nodes = [line("# " + key + "/  " + t.title, "term__note")];
      t.repos.forEach(function (r) {
        var d = el("div", "term__repo");
        d.appendChild(link(GH + r[0], r[0])); d.appendChild(el("span", null, r[1])); d.appendChild(el("small", null, r[2]));
        nodes.push(d);
      });
      return nodes;
    }
    function withLink(prefix, href, text) { var p = line(prefix); p.appendChild(link(href, text)); return p; }
    var COMMANDS = {
      help: function () {
        return [line("topics    agents, mcp, backend, eval", "term__note"), line("about     whoami, skills, contact, resume", "term__note"),
          line("shell     ls, clear, help", "term__note")];
      },
      ls: function () { return Object.keys(TOPICS).map(function (k) { return line(k + "/"); }); },
      whoami: function () { return [line("Aman Kumar, AI/ML Engineer and AI Agent Engineer"), line("Noida / Kanpur, India", "term__note")]; },
      skills: function () {
        return [line("agents      LangChain, LangGraph, MCP, multi-agent systems"), line("evaluation  LLM benchmarking, Pass@K, agent trajectory evaluation"),
          line("rag         enterprise RAG, vector search, source-grounded retrieval"), line("mlops       vLLM, NVIDIA NIM, SageMaker, EKS, Databricks, Terraform"),
          line("backend     Python, Java, FastAPI, Spring Boot")];
      },
      contact: function () { return [withLink("email     ", "mailto:amankumar.ak0012@gmail.com", "amankumar.ak0012@gmail.com"), withLink("linkedin  ", "https://www.linkedin.com/in/amanastel/", "linkedin.com/in/amanastel")]; },
      resume: function () { return [withLink("", "assets/pdf/Aman_Kumar_AI_ML_Engineer.pdf", "Aman_Kumar_AI_ML_Engineer.pdf")]; },
    };
    function resolve(raw) {
      var words = raw.toLowerCase().replace(/[^a-z0-9@_\- ]/g, " ").split(/\s+/).filter(Boolean);
      for (var i = words.length - 1; i >= 0; i--) {           // "gh repo list amanastel --topic eval" also works
        var w = ALIAS[words[i]] || words[i];
        if (TOPICS[w]) return function () { return repoList(w); };
      }
      for (var k = 0; k < words.length; k++) if (COMMANDS[words[k]]) return COMMANDS[words[k]];
      return null;
    }
    function run(raw) {
      raw = raw.trim().slice(0, 80);
      if (!raw) return;
      if (/^(clear|cls)$/i.test(raw)) { out.textContent = ""; return; }
      var echo = line("", "term__echo"); echo.appendChild(el("span", "term__prompt", "$")); echo.appendChild(document.createTextNode(" " + raw));
      var fn = resolve(raw);
      var nodes = fn ? fn() : [line("command not found: " + raw, "term__err"), line("Type help to see what works.", "term__note")];
      out.appendChild(echo);
      nodes.forEach(function (n) { out.appendChild(n); });
      if (animate) gsap.from(nodes, { opacity: 0, y: 6, duration: 0.3, stagger: 0.05, ease: "power2.out" });
      while (out.childNodes.length > 60) out.removeChild(out.firstChild);
      body.scrollTop = body.scrollHeight;
    }
    form.addEventListener("submit", function (e) { e.preventDefault(); run(input.value); input.value = ""; });
    $("#term").addEventListener("click", function (e) {
      var b = e.target.closest("[data-cmd]");
      if (b) run(b.getAttribute("data-cmd"));
    });
  })();

  /* ---------- project demos: each one explains what that project does ---------- */
  (function () {
    var pace = reduceMotion ? 0 : 1;
    function wait(ms) { return new Promise(function (r) { setTimeout(r, ms * pace); }); }
    function demo(name, setup) { var root = $('[data-demo="' + name + '"]'); if (root) setup(root, $(".demo__cap", root)); }
    function busy(btn, fn) {
      return function () {
        if (btn.disabled) return;
        btn.disabled = true;
        Promise.resolve(fn()).then(function () { btn.disabled = false; });
      };
    }

    // 1. benchmark pipeline: three stages, then ten tasks through six gates
    demo("pipe", function (root, cap) {
      var stages = $$("[data-stage]", root), grid = $(".pipe__grid", root), run = $('[data-act="run"]', root), cells = [];
      var INFO = [
        "Hygiene: pins dependencies, containerizes the repository, generates tests, and applies lint and format configuration.",
        "Knowledge layer: builds a repository graph and a machine-readable description of the codebase.",
        "Tasks: mines, builds, and validates benchmark tasks. Each ships a verifier and recorded evidence.",
      ];
      for (var g = 0; g < 6; g++) for (var t = 0; t < 10; t++) { var c = document.createElement("i"); grid.appendChild(c); cells.push(c); }
      function pick(i) { stages.forEach(function (b, k) { b.classList.toggle("is-on", k === i); }); if (i >= 0) cap.textContent = INFO[i]; }
      stages.forEach(function (b, i) { b.addEventListener("click", function () { pick(i); }); });
      run.addEventListener("click", busy(run, async function () {
        cells.forEach(function (c) { c.className = ""; });
        stages.forEach(function (b) { b.classList.remove("is-done"); });
        for (var i = 0; i < 3; i++) { pick(i); await wait(1100); stages[i].classList.add("is-done"); }
        for (var t = 0; t < 10; t++) {
          for (var g = 0; g < 6; g++) cells[g * 10 + t].classList.add("is-live");
          await wait(110);
          for (g = 0; g < 6; g++) { cells[g * 10 + t].classList.remove("is-live"); cells[g * 10 + t].classList.add("is-on"); }
        }
        pick(-1);
        cap.textContent = "On the target repository the pipeline produced 10 benchmark tasks, and all 10 passed all six validation gates.";
      }));
    });

    // 2. SDLC assistant: a requirement moves through the agents
    demo("sdlc", function (root, cap) {
      var nodes = $$("[data-step]", root), packet = $(".flow__packet", root), outs = $$(".flow__out li", root), run = $('[data-act="run"]', root);
      var INFO = [
        "The requirement is read with enterprise RAG over PDF, DOCX, PPTX, XLSX, and Markdown documents.",
        "The analysis agent breaks the requirement down and checks it against retrieved context.",
        "The story agent drafts user stories from the analysis.",
        "The test agent writes manual test cases for each story.",
        "Work items are created in Azure DevOps through MCP integrations.",
      ];
      function at(i) {
        nodes.forEach(function (n, k) { n.classList.toggle("is-on", k === i); });
        cap.textContent = INFO[i];
        var pos = (i / (nodes.length - 1)) * 100;
        packet.style.left = pos + "%"; packet.style.setProperty("--pos", pos + "%");
      }
      nodes.forEach(function (n, i) { n.addEventListener("click", function () { packet.style.opacity = 1; at(i); }); });
      run.addEventListener("click", busy(run, async function () {
        outs.forEach(function (o) { o.classList.remove("is-on"); });
        nodes.forEach(function (n) { n.classList.remove("is-done"); });
        packet.style.opacity = 1;
        for (var i = 0; i < nodes.length; i++) {
          at(i); await wait(1150);
          nodes[i].classList.add("is-done");
          if (i > 0) outs[i - 1].classList.add("is-on");
        }
        nodes.forEach(function (n) { n.classList.remove("is-on"); });
        cap.textContent = "One requirement became an analysis, user stories, test cases, and Azure DevOps work items.";
      }));
    });

    // 3. enterprise RAG: retrieve, ground, validate, trace
    demo("rag", function (root, cap) {
      var docsEl = $(".rag__docs", root), answer = $(".rag__answer", root), cites = $(".rag__cites", root);
      var trace = $$(".rag__trace li", root), run = $('[data-act="run"]', root), seg = $$("[data-k]", root), k = 3, docs = [];
      ["PDF", "DOCX", "XLSX", "PPTX", "PDF", "PDF", "DOCX", "XLSX", "PDF", "PPTX", "DOCX", "PDF"].forEach(function (t) {
        var d = document.createElement("span"); d.textContent = t; docsEl.appendChild(d); docs.push(d);
      });
      seg.forEach(function (b) { b.addEventListener("click", function () {
        k = +b.getAttribute("data-k"); seg.forEach(function (x) { x.classList.toggle("is-on", x === b); });
        cap.textContent = "The next question will retrieve the " + k + " closest chunks.";
      }); });
      run.addEventListener("click", busy(run, async function () {
        docs.forEach(function (d) { d.className = ""; var b = $("b", d); if (b) d.removeChild(b); });
        answer.classList.remove("is-on"); cites.textContent = "";
        trace.forEach(function (t) { t.className = ""; });
        trace[0].classList.add("is-live");
        cap.textContent = "Retrieve: the question is embedded and compared with every ingested chunk.";
        for (var i = 0; i < docs.length; i++) { docs[i].classList.add("is-scan"); await wait(55); docs[i].classList.remove("is-scan"); }
        var order = docs.map(function (_, i) { return i; }).sort(function () { return Math.random() - 0.5; }).slice(0, k);
        order.forEach(function (idx, n) { var b = document.createElement("b"); b.textContent = n + 1; docs[idx].appendChild(b); docs[idx].classList.add("is-hit"); });
        trace[0].className = "is-on"; trace[1].classList.add("is-live"); await wait(700);
        cap.textContent = "Ground: the answer is written only from those " + k + " chunks, and each claim carries its source.";
        answer.classList.add("is-on");
        order.forEach(function (_, n) { var c = document.createElement("span"); c.textContent = "[" + (n + 1) + "]"; cites.appendChild(c); });
        await wait(900); trace[1].className = "is-on"; trace[2].classList.add("is-live");
        cap.textContent = "Validate: automated checks and evaluations test the response for consistency.";
        await wait(900); trace[2].className = "is-on"; trace[3].classList.add("is-live");
        await wait(600); trace[3].className = "is-on";
        cap.textContent = "Trace: the retrieval and agent run are recorded in LangSmith, so the answer can be audited.";
      }));
    });

    // 4. agent platform: the supervisor routes each request to one specialist
    demo("sup", function (root, cap) {
      var reqs = $$("[data-req]", root), workers = $$("[data-worker]", root), wires = $$("[data-w]", root);
      var INFO = [
        "Routed to the knowledge agent, which answers from documents with RAG over ChromaDB.",
        "Routed to the voice agent: real-time speech in and out over LiveKit, OpenAI Realtime/WebRTC, and ElevenLabs.",
        "Routed to the workflow agent, which acts through SharePoint, Calendar, and Email, with long jobs queued on Azure Service Bus.",
      ];
      reqs.forEach(function (b, i) { b.addEventListener("click", function () {
        reqs.forEach(function (x, k) { x.classList.toggle("is-on", k === i); });
        workers.forEach(function (w, k) { w.classList.toggle("is-on", k === i); w.classList.toggle("is-dim", k !== i); });
        wires.forEach(function (w, k) { w.classList.toggle("is-on", k === i); });
        cap.textContent = INFO[i];
      }); });
    });

    // 5. scheduling: travel time decides where the new meeting can go
    demo("cal", function (root, cap) {
      var ev = $('[data-ev="c"]', root), travel = $('[data-ev="t"]', root), run = $('[data-act="run"]', root), seg = $$("[data-t]", root), mins = 30, placed = false;
      function clock(h) { var m = Math.round((h % 1) * 60); return Math.floor(h) + ":" + (m < 10 ? "0" : "") + m; }
      function place() {
        var t = mins / 60;
        travel.style.setProperty("--d", t); ev.style.setProperty("--s", 2 + t);
        cap.textContent = "The agent added " + mins + " minutes of travel and moved the meeting to " + clock(11 + t) + ". It still ends before Meeting B.";
      }
      seg.forEach(function (b) { b.addEventListener("click", function () {
        mins = +b.getAttribute("data-t"); seg.forEach(function (x) { x.classList.toggle("is-on", x === b); });
        if (placed) place(); else cap.textContent = "Site 2 is " + mins + " minutes from site 1. Now schedule the meeting.";
      }); });
      run.addEventListener("click", busy(run, async function () {
        placed = false; travel.classList.remove("is-in"); ev.className = "cal__ev cal__ev--new"; ev.style.setProperty("--s", 2);
        await wait(250);
        ev.classList.add("is-in", "is-bad");
        cap.textContent = "Requested 11:00 at site 2. Meeting A ends at 11:00 at site 1, so there is no time to travel: a conflict.";
        await wait(1700);
        travel.classList.add("is-in"); ev.classList.remove("is-bad"); ev.classList.add("is-ok"); placed = true; place();
      }));
    });

    // 6. meeting assistant: audio to transcript, summary, follow-ups, CRM
    demo("meet", function (root, cap) {
      var wave = $(".meet__wave", root), steps = $$(".meet__steps li", root), tabs = $$("[data-tab]", root), panel = $(".meet__panel", root), dest = $(".meet__dest", root);
      var run = $('[data-act="run"]', root), bars = [], played = false;
      var DEST = [
        "Summary: written after the call and shared with the team.",
        "Follow-ups: turned into tasks and messages across Slack, Jira, ClickUp, Linear, Gmail, and Google Calendar.",
        "CRM update: HubSpot and Salesforce records are updated automatically.",
      ];
      var seed = 9;
      for (var i = 0; i < 44; i++) { seed = (seed * 16807) % 2147483647; var b = document.createElement("i"); b.style.setProperty("--h", 18 + (seed % 78)); wave.appendChild(b); bars.push(b); }
      function show(i) {
        tabs.forEach(function (t, k) { t.setAttribute("aria-selected", String(k === i)); });
        dest.textContent = played ? DEST[i] : "Play the meeting to produce this output.";
        panel.classList.remove("is-on");
        if (played) requestAnimationFrame(function () { requestAnimationFrame(function () { panel.classList.add("is-on"); }); });
      }
      tabs.forEach(function (t, i) { t.addEventListener("click", function () { show(i); }); });
      show(0);
      run.addEventListener("click", busy(run, async function () {
        played = false; show(0);
        bars.forEach(function (b) { b.classList.remove("is-on"); });
        steps.forEach(function (st) { st.className = ""; });
        steps[0].classList.add("is-live");
        cap.textContent = "Transcribe: the meeting audio from Zoom or Microsoft Teams becomes text.";
        for (var i = 0; i < bars.length; i++) { bars[i].classList.add("is-on"); await wait(38); }
        var TEXT = ["Summarize: an LLM condenses the transcript.", "Follow-ups: action items and objections are extracted.", "CRM update: the deal record is brought up to date."];
        for (var k = 1; k < steps.length; k++) {
          steps[k - 1].className = "is-on"; steps[k].classList.add("is-live");
          cap.textContent = TEXT[k - 1]; await wait(850);
        }
        steps[3].className = "is-on"; played = true; show(0);
        cap.textContent = "Done. Open each output to see where it is sent.";
      }));
    });

    // evaluation card: simulated run and documented results
    var evTabs = $$(".evalrun__tabs [data-view]"), sim = $("#evalrun-sim"), doc = $("#evalrun-doc");
    $$(".result__dots").forEach(function (d) {
      var pass = +d.getAttribute("data-pass"), total = +d.getAttribute("data-total");
      for (var i = 0; i < total; i++) { var c = document.createElement("i"); if (i < pass) c.className = "is-pass"; d.appendChild(c); }
      d.setAttribute("role", "img"); d.setAttribute("aria-label", pass + " of " + total + " passed");
    });
    evTabs.forEach(function (t) { t.addEventListener("click", function () {
      var view = t.getAttribute("data-view");
      evTabs.forEach(function (x) { x.setAttribute("aria-selected", String(x === t)); });
      sim.hidden = view !== "sim"; doc.hidden = view !== "doc";
    }); });
  })();

  /* ---------- pointer micro-interactions ---------- */
  if (finePointer) {
    $$(".focus__item, .skillmap__item, .project, .evalrun, .term").forEach(function (card) {
      card.addEventListener("pointermove", function (e) {
        var r = card.getBoundingClientRect();
        card.style.setProperty("--mx", e.clientX - r.left + "px");
        card.style.setProperty("--my", e.clientY - r.top + "px");
      });
    });
    if (animate) {
      $$("[data-magnetic]").forEach(function (el) {
        var xTo = gsap.quickTo(el, "x", { duration: 0.5, ease: "power3.out" });
        var yTo = gsap.quickTo(el, "y", { duration: 0.5, ease: "power3.out" });
        el.addEventListener("pointermove", function (e) {
          var r = el.getBoundingClientRect();
          xTo((e.clientX - r.left - r.width / 2) * 0.22); yTo((e.clientY - r.top - r.height / 2) * 0.3);
        });
        el.addEventListener("pointerleave", function () { xTo(0); yTo(0); });
      });
      var portrait = $("#portrait"), pmask = portrait && $(".portrait__mask", portrait);
      if (pmask) {
        var rx = gsap.quickTo(pmask, "rotationX", { duration: 0.7, ease: "power3.out" });
        var ry = gsap.quickTo(pmask, "rotationY", { duration: 0.7, ease: "power3.out" });
        portrait.addEventListener("pointermove", function (e) {
          var r = portrait.getBoundingClientRect();
          ry(((e.clientX - r.left) / r.width - 0.5) * 9); rx(-((e.clientY - r.top) / r.height - 0.5) * 9);
        });
        portrait.addEventListener("pointerleave", function () { rx(0); ry(0); });
      }
    }
  }

  /* ---------- per-scroll bookkeeping (works with or without GSAP) ---------- */
  var timeline = $("#timeline"), jobs = timeline ? $$(".job", timeline) : [];
  var progressBar = $("#progress"), sceneChip = $("#scene-caption"), footerEl = $(".footer");
  var captionText = $("#scene-caption-text");
  var CAPTIONS = ["Agent graph", "Neural network", "Pass@5 matrix", "Data flow", "Embedding space"];
  var scene = null, stageAnchors = [], heroStage = $("#hero-stage");
  var isMobile = window.matchMedia("(max-width: 960px)").matches;

  // where each formation sits: x, y in half-viewport units, scale as a share of viewport height
  function stageLayout(i) {
    var m = isMobile;
    return [
      null,
      { x: 0, y: m ? 0 : -0.06, scale: m ? 0.5 : 0.7, alpha: m ? 0.13 : 0.34, tilt: 0 },
      { x: m ? 0 : -0.06, y: m ? 0 : -0.1, scale: m ? 0.5 : 0.8, alpha: m ? 0.13 : 0.26, tilt: -0.3 },
      { x: m ? 0.86 : 0.84, y: 0, scale: 1.5, alpha: m ? 0.22 : 0.55, tilt: 0.12 },
      { x: m ? 0 : 0.52, y: m ? 0.1 : 0, scale: m ? 0.5 : 0.72, alpha: m ? 0.28 : 0.9, tilt: 0.2 },
    ][i];
  }
  var sceneStops = {};
  $$("[data-scene-stop]").forEach(function (el) { sceneStops[el.getAttribute("data-scene-stop")] = el; });
  function stopVisible(el) { return el && el.offsetHeight > 0; }
  function layoutFor(i) {
    if (i === 0) return heroLayout();
    var el = sceneStops[i];
    if (stopVisible(el)) {
      var r = el.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight, room = r.height - 122;
      return { x: 0, y: -(((r.top + room / 2) / vh) * 2 - 1), scale: (Math.min(r.width, room) / vh) * (i === 2 ? 1.08 : 0.9), alpha: 1, tilt: i === 2 ? -0.12 : 0.15 };
    }
    return stageLayout(i);
  }
  function heroLayout() {
    var r = heroStage.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight;
    if (isMobile) r = { left: r.left, top: r.top, width: r.width, height: r.height - 52 };
    return {
      x: ((r.left + r.width / 2) / vw) * 2 - 1,
      y: -(((r.top + r.height / 2) / vh) * 2 - 1),
      scale: (Math.min(r.width, r.height) / vh) * 1.04, alpha: 1, tilt: 0.1,
    };
  }
  function measureAnchors() {
    isMobile = window.matchMedia("(max-width: 960px)").matches;
    var vh = window.innerHeight;
    stageAnchors = [["#home", 0, 1], ["#focus", 1, 1], ["#about", 1, 0.55], ["#evaluation", 2, 1], ["#experience", 3, 1], ["#github", 3, 1], ["#contact", 4, 1]]
      .map(function (p) {
        var el = $(p[0]); if (!el) return null;
        var r = el.getBoundingClientRect(), stop = $("[data-scene-stop]", el);
        if (stopVisible(stop) && +stop.getAttribute("data-scene-stop") === p[1]) {   // settle the formation on its own stage
          var sr = stop.getBoundingClientRect();
          return { y: sr.top + window.scrollY + sr.height * 0.5, stage: p[1], dim: 1 };
        }
        return { y: r.top + window.scrollY + Math.min(r.height, vh) * 0.5, stage: p[1], dim: p[2] };
      }).filter(Boolean);
    stageAnchors[0].y = vh * 0.5;
  }
  var sceneDim = 1;                       // some sections ask the scene to step back behind long copy
  function stageAt(probe) {
    var a = stageAnchors;
    sceneDim = 1;
    if (!a.length || probe <= a[0].y) return 0;
    for (var i = 0; i < a.length - 1; i++) {
      if (probe <= a[i + 1].y) {
        var t = (probe - a[i].y) / Math.max(1, a[i + 1].y - a[i].y);
        t = Math.min(1, Math.max(0, (t - 0.3) / 0.4));   // hold each formation, then travel
        t = t * t * (3 - 2 * t);
        sceneDim = a[i].dim + (a[i + 1].dim - a[i].dim) * t;
        return a[i].stage + (a[i + 1].stage - a[i].stage) * t;
      }
    }
    return a[a.length - 1].stage;
  }
  function mix(a, b, t) { return a + (b - a) * t; }
  var lastCaption = -1;

  var lastScrollY = window.scrollY;
  function onScroll() {
    var y = window.scrollY, vh = window.innerHeight;
    if (coreScene) coreScene.boost(Math.min(0.35, Math.abs(y - lastScrollY) / 900));
    lastScrollY = y;
    header.classList.toggle("is-stuck", y > 8);
    var max = document.documentElement.scrollHeight - vh;
    if (progressBar) progressBar.style.transform = "scaleX(" + (max > 0 ? Math.min(1, y / max) : 0).toFixed(4) + ")";

    var probe = y + vh * 0.35, current = -1;
    linkSections.forEach(function (s, i) { if (s && s.getBoundingClientRect().top + y <= probe) current = i; });
    links.forEach(function (a, i) { a.classList.toggle("is-active", i === current); });

    var chipEl = sceneChip, foot = footerEl;
    if (chipEl && foot) chipEl.classList.toggle("is-away", foot.getBoundingClientRect().top < vh - 20);

    if (timeline) {
      var rect = timeline.getBoundingClientRect(), mid = vh * 0.55;
      timeline.style.setProperty("--progress", Math.min(1, Math.max(0, (mid - rect.top) / rect.height)).toFixed(4));
      jobs.forEach(function (job) { job.classList.toggle("is-reached", job.getBoundingClientRect().top < mid); });
    }

    if (scene) {
      var s = stageAt(y + vh * 0.5), lo = Math.floor(s), hi = Math.min(4, lo + 1), t = s - lo;
      var A = layoutFor(lo), B = layoutFor(hi);
      var T = scene.target;
      T.stage = s; T.x = mix(A.x, B.x, t); T.y = mix(A.y, B.y, t);
      T.scale = mix(A.scale, B.scale, t); T.alpha = mix(A.alpha, B.alpha, t) * sceneDim; T.tilt = mix(A.tilt, B.tilt, t);
      var c = Math.round(s);
      if (c !== lastCaption && captionText) { lastCaption = c; captionText.textContent = CAPTIONS[c]; }
    }
  }
  var ticking = false;
  function requestScroll() { if (!ticking) { ticking = true; requestAnimationFrame(function () { ticking = false; onScroll(); }); } }
  window.addEventListener("scroll", requestScroll, { passive: true });
  window.addEventListener("resize", function () { measureAnchors(); requestScroll(); });

  /* ---------- touch and pointer control of the 3D scene ---------- */
  function sendPulse(source) {
    if (!scene) return;
    scene.pulse();
    var chip = $("#scene-caption");
    if (chip) { chip.classList.remove("is-fired"); void chip.offsetWidth; chip.classList.add("is-fired"); }
    if (source && animate) gsap.fromTo(source, { scale: 0.94 }, { scale: 1, duration: 0.5, ease: "elastic.out(1, 0.5)", clearProps: "scale" });
  }
  $$("[data-scene-pulse], #scene-caption").forEach(function (b) {
    b.addEventListener("click", function (e) { e.stopPropagation(); sendPulse(b); });
  });
  $$("[data-scene-touch]").forEach(function (el) {
    var down = false, moved = 0, lastX = 0, startY = 0;
    el.addEventListener("pointerdown", function (e) {
      if (!scene || e.target.closest("button, a")) return;
      down = true; moved = 0; lastX = e.clientX; startY = e.clientY; scene.hold(true); el.classList.add("is-dragging");
    });
    window.addEventListener("pointermove", function (e) {
      if (!down) return;
      var dx = e.clientX - lastX; lastX = e.clientX; moved += Math.abs(dx);
      scene.drag(dx);
    }, { passive: true });
    function end(e) {
      if (!down) return;
      down = false; scene.hold(false); el.classList.remove("is-dragging");
      if (moved < 6 && Math.abs((e.clientY || startY) - startY) < 8) sendPulse(null);   // a tap, not a drag or a scroll
    }
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", function () { if (down) { down = false; scene.hold(false); el.classList.remove("is-dragging"); } });
  });

  /* ---------- focus cards: where the work was done ---------- */
  $$(".focus__more").forEach(function (btn) {
    var panel = document.getElementById(btn.getAttribute("aria-controls"));
    btn.addEventListener("click", function () {
      var open = btn.getAttribute("aria-expanded") !== "true";
      btn.setAttribute("aria-expanded", String(open));
      panel.hidden = !open;
      if (open && animate) gsap.from(panel, { opacity: 0, y: -8, duration: 0.4, ease: "power3.out" });
      if (hasGsap) ScrollTrigger.refresh();
    });
  });

  /* ---------- footer: local time where I work ---------- */
  var footTime = $("#footer-time");
  if (footTime && window.Intl) {
    var fmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" });
    var tick = function () { footTime.textContent = fmt.format(new Date()) + " local time"; };
    tick(); setInterval(tick, 30000);
  }

  /* ---------- the AI core: six project streams into one core ---------- */
  var coreScene = null;
  var CORE = [
    ["AI Task Benchmark Pipeline", "Carries a Python repository in and validated benchmark tasks out: pinned, containerized, and checked by six validation gates.", "Python, Docker, mutation testing", "pipe"],
    ["AI-Powered SDLC Assistant Platform", "Carries a requirement through analysis, story and test agents until it lands as Azure DevOps work items.", "FastAPI, LangChain, LangGraph, MCP", "sdlc"],
    ["Enterprise RAG, MCP API and AI Governance Suite", "Carries a question to the document store and back as a source-grounded answer, validated and traced in LangSmith.", "RAG, MCP, LangSmith, vector search", "rag"],
    ["Enterprise AI Agent Platform", "Carries each request to a supervisor, which routes it to a knowledge, voice, or workflow agent.", "LangChain, LangGraph, ChromaDB, LiveKit", "sup"],
    ["AI Scheduling Platform", "Carries meeting requests to supervisor-worker agents that plan around calendars and travel time.", "FastAPI, LangGraph, Google Maps", "cal"],
    ["AI Meeting Assistant", "Carries meeting audio through transcription, summary, and follow-ups into the CRM.", "Spring Boot, GPT, Mistral, Llama", "meet"],
  ];
  var goToProject = function (i) {
    var card = $$(".project")[i]; if (!card) return;
    if (lenis) lenis.scrollTo(card, { offset: -90, duration: 1.2 }); else card.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  };
  (function () {
    var stage = $("#core-stage"); if (!stage) return;
    var nodes = $$(".core__node", stage), listBtns = $$(".core__list [data-core]"), hit = $("#core-hit");
    var readout = $(".core__readout"), status = $("#core-status"), title = $("#core-title"), text = $("#core-text"), stack = $("#core-stack"), open = $("#core-open");
    var selected = -1, idleTimer = 0;
    // resting positions, used when the 3D core is unavailable
    nodes.forEach(function (n, i) {
      var a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      n.style.setProperty("--x", (50 + Math.cos(a) * 37).toFixed(2) + "%"); n.style.setProperty("--y", (50 - Math.sin(a) * 33).toFixed(2) + "%");
    });
    function select(i) {
      selected = selected === i ? -1 : i;
      nodes.concat(listBtns).forEach(function (b) { b.setAttribute("aria-pressed", String(+b.getAttribute("data-core") === selected)); });
      readout.classList.toggle("is-active", selected >= 0);
      if (selected < 0) {
        status.textContent = "Idle. Six streams open."; title.textContent = "Select a stream";
        text.textContent = "Choose a numbered node or a project below to see what that stream carries. Tap the core to send a signal, or drag to turn it.";
        stack.textContent = ""; open.hidden = true;
      } else {
        var d = CORE[selected];
        status.textContent = "Stream " + (selected + 1) + " active"; title.textContent = d[0]; text.textContent = d[1]; stack.textContent = d[2]; open.hidden = false;
        if (animate) gsap.from([title, text, stack, open], { opacity: 0, y: 10, duration: 0.45, stagger: 0.06, ease: "power3.out", overwrite: true, clearProps: "opacity,transform" });
      }
      if (coreScene) coreScene.select(selected);
    }
    nodes.concat(listBtns).forEach(function (b) { b.addEventListener("click", function (e) { e.stopPropagation(); select(+b.getAttribute("data-core")); }); });
    open.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); if (selected >= 0) goToProject(selected); });
    function fire() {
      hit.classList.remove("is-fired"); void hit.offsetWidth; hit.classList.add("is-fired");
      if (coreScene) coreScene.pulse();
      var was = status.textContent;
      status.textContent = "Signal sent through the core";
      clearTimeout(idleTimer); idleTimer = setTimeout(function () { status.textContent = selected >= 0 ? "Stream " + (selected + 1) + " active" : "Idle. Six streams open."; }, 1400);
    }
    hit.addEventListener("click", function (e) { e.stopPropagation(); fire(); });
    // pointer: look toward the cursor, drag to turn
    var down = false, lastX = 0;
    stage.addEventListener("pointermove", function (e) {
      if (!coreScene) return;
      var r = stage.getBoundingClientRect();
      if (e.pointerType === "mouse") coreScene.pointer((e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5);
      if (down) { coreScene.drag(e.clientX - lastX); lastX = e.clientX; }
    });
    stage.addEventListener("pointerleave", function () { if (coreScene) coreScene.pointer(0, 0); });
    stage.addEventListener("pointerdown", function (e) {
      if (!coreScene || e.target.closest("button")) return;
      down = true; lastX = e.clientX; coreScene.hold(true); stage.classList.add("is-dragging");
    });
    function release() { if (down) { down = false; coreScene.hold(false); stage.classList.remove("is-dragging"); } }
    window.addEventListener("pointerup", release); window.addEventListener("pointercancel", release);
    window.__coreSetup = function (api) {
      coreScene = api;
      if ("IntersectionObserver" in window) new IntersectionObserver(function (en) { coreScene.setVisible(en[0].isIntersecting); }, { rootMargin: "120px" }).observe(stage);
      else coreScene.setVisible(true);
      window.addEventListener("resize", function () { coreScene.resize(); });
      if (selected >= 0) coreScene.select(selected);
    };
    window.__coreNodes = nodes;
  })();

  /* ---------- 3D scene: loaded after first paint ---------- */
  function loadScene() {
    var canvas = $("#scene");
    if (!canvas || reduceMotion) return;
    var probeCanvas = document.createElement("canvas");
    if (!(probeCanvas.getContext("webgl2") || probeCanvas.getContext("webgl"))) return;
    var s = document.createElement("script");
    s.src = "assets/js/scene.min.js?v=17"; s.async = true;
    s.onload = function () {
      if (!window.PortfolioScene) return;
      scene = window.PortfolioScene.initScene(canvas, { mobile: isMobile || !finePointer });
      if (!scene) return;
      var coreCanvas = $("#core-canvas");
      if (coreCanvas && window.__coreSetup) {
        root.classList.add("has-core");     // the canvas must be laid out before it is measured
        var nodes = window.__coreNodes;
        var api = window.PortfolioScene.initCore(coreCanvas, {
          mobile: isMobile || !finePointer,
          onFrame: function (pts) { for (var i = 0; i < nodes.length; i++) { nodes[i].style.setProperty("--x", pts[i].x.toFixed(2) + "%"); nodes[i].style.setProperty("--y", pts[i].y.toFixed(2) + "%"); } },
        });
        if (api) window.__coreSetup(api); else root.classList.remove("has-core");
      }
      root.classList.add("has-webgl");
      if (hasGsap) ScrollTrigger.refresh();     // the small-screen stages now take up space
      measureAnchors(); onScroll();
    };
    document.head.appendChild(s);
  }

  /* ---------- choreography ---------- */
  function splitWords(el) {
    var words = el.textContent.trim().split(/\s+/);
    el.setAttribute("aria-label", el.textContent.trim());
    el.innerHTML = words.map(function (w) { return '<span class="w" aria-hidden="true"><span class="wi">' + w + "</span></span>"; }).join(" ");
    return $$(".wi", el);
  }

  function choreograph() {
    var ease = "power4.out";
    gsap.defaults({ ease: ease, duration: 1 });

    // hero: one orchestrated entrance
    var nameWords = splitWords($(".hero__title")), stmtWords = splitWords($(".hero__statement"));
    gsap.set([".hero__copy", ".hero__stage", ".facts"], { visibility: "visible" });
    var intro = gsap.timeline({ delay: 0.1 });
    intro
      .from(".hero__core", { scale: 0.4, opacity: 0, duration: 1.4, ease: "expo.out" }, 0)
      .from(".hero__who", { opacity: 0, y: 16, duration: 0.8 }, 0.15)
      .from(nameWords, { yPercent: 110, duration: 1.2, stagger: 0.09 }, 0.2)
      .from(stmtWords, { yPercent: 110, duration: 0.9, stagger: 0.035 }, 0.55)
      .from(".hero__lede, .hero__actions, .hero__status", { opacity: 0, y: 22, duration: 0.9, stagger: 0.09 }, 0.85)
      .from(".hero__legend li", { opacity: 0, y: 10, duration: 0.6, stagger: 0.08 }, 1.2)
      .from(".facts > div", { opacity: 0, y: 26, duration: 0.9, stagger: 0.08 }, 1.0);

    // facts count up
    $$(".facts dd").forEach(function (dd) {
      var m = dd.textContent.match(/^([\d.]+)(.*)$/); if (!m) return;
      var end = parseFloat(m[1]), dec = (m[1].split(".")[1] || "").length, o = { v: 0 };
      gsap.to(o, { v: end, duration: 1.8, delay: 1.1, ease: "power2.out", onUpdate: function () { dd.textContent = o.v.toFixed(dec) + m[2]; } });
    });

    // hero scrolls away with depth
    gsap.matchMedia().add("(min-width: 961px)", function () {
      gsap.to(".hero__copy", { yPercent: -12, opacity: 0.25, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });
    });
    gsap.to(".backdrop__glow--a", { yPercent: 40, xPercent: -18, ease: "none", scrollTrigger: { trigger: document.body, start: "top top", end: "bottom bottom", scrub: 1 } });
    gsap.to(".backdrop__glow--b", { yPercent: -55, xPercent: 30, ease: "none", scrollTrigger: { trigger: document.body, start: "top top", end: "bottom bottom", scrub: 1 } });
    gsap.to(".backdrop__grid", { backgroundPositionY: "-240px", ease: "none", scrollTrigger: { trigger: document.body, start: "top top", end: "bottom bottom", scrub: 1 } });

    // section titles: words rise, rule draws
    $$(".section__title, .contact__title").forEach(function (h) {
      var words = splitWords(h);
      var tl = gsap.timeline({ scrollTrigger: { trigger: h, start: "top 86%", once: true } });
      tl.from(words, { yPercent: 110, duration: 1, stagger: 0.06 });
      if (h.classList.contains("section__title")) tl.fromTo(h, { "--rule": 0 }, { "--rule": 1, duration: 1.3, ease: "power3.inOut" }, 0.1);
    });

    // icons draw themselves
    function drawIcons(scope) {
      return $$(".focus__icon path, .focus__icon circle, .focus__icon rect, .focus__icon ellipse", scope).map(function (el) {
        var len = el.getTotalLength ? el.getTotalLength() : 100;
        gsap.set(el, { strokeDasharray: len, strokeDashoffset: len });
        return el;
      });
    }
    function cardGroup(selector, trigger, cols) {
      var cards = $$(selector);
      cards.forEach(function (card, i) {
        var icons = drawIcons(card);
        var tl = gsap.timeline({ scrollTrigger: { trigger: card, start: "top 88%", once: true }, delay: (i % cols) * 0.09 });
        tl.from(card, { opacity: 0, y: 46, rotationX: -10, transformPerspective: 900, transformOrigin: "50% 100%", duration: 1.1, clearProps: "transform" })
          .to(icons, { strokeDashoffset: 0, duration: 1.1, stagger: 0.05, ease: "power2.out" }, 0.25);
        var chips = $$(".chips li", card);
        if (chips.length) tl.from(chips, { opacity: 0, y: 10, duration: 0.5, stagger: 0.02 }, 0.35);
      });
    }
    cardGroup(".focus__item", ".focus", window.innerWidth > 1100 ? 3 : window.innerWidth > 760 ? 2 : 1);
    cardGroup(".skillmap__item", ".skillmap", window.innerWidth > 760 ? 2 : 1);
    gsap.from(".stack", { opacity: 0, y: 20, scrollTrigger: { trigger: ".stack", start: "top 92%", once: true } });

    // about: copy cascades, portrait wipes in and drifts
    gsap.from(".about__body > *", { opacity: 0, y: 30, stagger: 0.1, scrollTrigger: { trigger: ".about__body", start: "top 80%", once: true } });
    gsap.from(".portrait__mask", { clipPath: "inset(100% 0% 0% 0% round 18px)", duration: 1.5, ease: "expo.inOut", scrollTrigger: { trigger: ".portrait", start: "top 82%", once: true } });
    gsap.fromTo(".portrait__img", { scale: 1.18 }, { scale: 1, duration: 1.9, ease: "expo.out", scrollTrigger: { trigger: ".portrait", start: "top 82%", once: true } });
    gsap.from(".portrait__frame", { opacity: 0, x: -14, y: -14, duration: 1.2, delay: 0.7, scrollTrigger: { trigger: ".portrait", start: "top 82%", once: true } });
    gsap.from(".portrait__plate, .about__now > div", { opacity: 0, y: 16, stagger: 0.1, delay: 0.9, scrollTrigger: { trigger: ".portrait", start: "top 82%", once: true } });
    gsap.to(".portrait", { yPercent: -7, ease: "none", scrollTrigger: { trigger: ".about", start: "top bottom", end: "bottom top", scrub: true } });

    // evaluation: copy cascades, the card lifts in and the run starts
    gsap.from(".evaluation__copy > *, .evaluation__list li", { opacity: 0, y: 26, stagger: 0.08, scrollTrigger: { trigger: ".evaluation__copy", start: "top 80%", once: true } });
    gsap.from(".evalrun", { opacity: 0, y: 60, rotationY: -14, transformPerspective: 1100, duration: 1.3, scrollTrigger: { trigger: ".evalrun", start: "top 82%", once: true, onEnter: function () { setTimeout(startEvalOnce, 500); } } });

    // experience: each role arrives from the rail
    jobs.forEach(function (job) {
      var tl = gsap.timeline({ scrollTrigger: { trigger: job, start: "top 84%", once: true } });
      tl.from($(".job__meta", job), { opacity: 0, x: -24, duration: 0.8 })
        .from($("h3", job), { opacity: 0, y: 22, duration: 0.8 }, 0.08)
        .from($$("li:not([hidden]), .job__more", job), { opacity: 0, x: 26, duration: 0.7, stagger: 0.06 }, 0.18);
    });

    // projects: horizontal pinned track on wide screens, staggered grid elsewhere
    var track = $("#projects-track"), bar = $("#projects-bar"), projects = $$(".project");
    var mm = gsap.matchMedia();
    mm.add("(min-width: 1100px) and (min-height: 800px)", function () {
      root.classList.add("is-horizontal");
      var dist = function () { return Math.max(0, track.scrollWidth - window.innerWidth); };
      var prevGo = goToProject;
      goToProject = function (i) {
        var st = ScrollTrigger.getById("projects"); if (!st) return prevGo(i);
        var y = st.start + (st.end - st.start) * (i / (projects.length - 1));
        if (lenis) lenis.scrollTo(y, { duration: 1.4 }); else window.scrollTo(0, y);
      };
      var tween = gsap.to(track, {
        x: function () { return -dist(); }, ease: "none",
        scrollTrigger: {
          id: "projects", trigger: "#projects", start: "top top", end: function () { return "+=" + dist(); },
          pin: true, scrub: 0.6, invalidateOnRefresh: true, anticipatePin: 1,
          onUpdate: function (self) { if (bar) bar.style.transform = "scaleX(" + self.progress.toFixed(4) + ")"; },
        },
      });
      projects.forEach(function (card) {
        gsap.from(card, { opacity: 0.25, scale: 0.92, ease: "none", immediateRender: false, scrollTrigger: { trigger: card, containerAnimation: tween, start: "left 100%", end: "left 62%", scrub: true } });
      });
      return function () { root.classList.remove("is-horizontal"); gsap.set(track, { clearProps: "transform" }); goToProject = prevGo; };
    });
    mm.add("(max-width: 1099px), (max-height: 799px)", function () {
      projects.forEach(function (card, i) {
        gsap.from(card, { opacity: 0, y: 50, duration: 1, delay: (i % 2) * 0.1, scrollTrigger: { trigger: card, start: "top 88%", once: true } });
      });
    });

    // AI core: the stage powers up, the panel follows
    gsap.from("#core-stage", { opacity: 0, scale: 0.82, duration: 1.4, ease: "expo.out", scrollTrigger: { trigger: "#core-stage", start: "top 82%", once: true } });
    gsap.from(".core__node", { opacity: 0, scale: 0, duration: 0.6, stagger: 0.08, delay: 0.5, ease: "back.out(2)", scrollTrigger: { trigger: "#core-stage", start: "top 82%", once: true } });
    gsap.from(".core__panel > *, .core__list button", { opacity: 0, y: 24, duration: 0.8, stagger: 0.06, scrollTrigger: { trigger: ".core__panel", start: "top 84%", once: true } });

    // GitHub: copy cascades, the terminal prints line by line
    gsap.from(".github__copy > *", { opacity: 0, y: 26, stagger: 0.1, scrollTrigger: { trigger: ".github__copy", start: "top 82%", once: true } });
    gsap.timeline({ scrollTrigger: { trigger: "#term", start: "top 80%", once: true } })
      .from("#term", { opacity: 0, y: 50, rotationX: 8, transformPerspective: 1100, duration: 1.1 })
      .from("#term .term__line", { opacity: 0, x: -10, duration: 0.35, stagger: 0.16, ease: "power2.out" }, 0.45);

    // education and contact
    gsap.from(".spec--edu > div", { opacity: 0, y: 24, stagger: 0.1, scrollTrigger: { trigger: ".spec--edu", start: "top 88%", once: true } });
    gsap.from(".contact__text, .contact__mail, .contact__links li", { opacity: 0, y: 26, stagger: 0.09, scrollTrigger: { trigger: ".contact__text", start: "top 88%", once: true } });

    gsap.from(".footer__brand > *, .footer__col, .footer__base", { opacity: 0, y: 24, duration: 0.9, stagger: 0.08, scrollTrigger: { trigger: ".footer", start: "top 92%", once: true } });

    ScrollTrigger.addEventListener("refresh", function () { measureAnchors(); onScroll(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { ScrollTrigger.refresh(); });
  }

  /* ---------- boot ---------- */
  if (animate) {
    try { choreograph(); } catch (err) { root.classList.remove("anim"); if (window.console) console.warn("[portfolio] animation disabled:", err); }
  } else {
  }
  measureAnchors(); onScroll();
  window.addEventListener("load", function () {
    measureAnchors(); onScroll();
    if ("requestIdleCallback" in window) requestIdleCallback(loadScene, { timeout: 1200 }); else setTimeout(loadScene, 300);
  });
})();
