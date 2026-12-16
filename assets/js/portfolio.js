/* ============================================================
   Aman Kumar — portfolio interactions
   ============================================================ */

// ---------- typing effect ----------
const roles = [
  "AI platforms.",
  "LLM evaluation benchmarks.",
  "multi-agent systems.",
  "enterprise RAG pipelines.",
  "real-time Voice AI.",
  "scalable backends.",
];

const typedEl = document.getElementById("typed");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if (typedEl) {
  if (reduceMotion) {
    typedEl.textContent = roles[0];
  } else {
    let roleIndex = 0;
    let charIndex = 0;
    let deleting = false;

    const tick = () => {
      const current = roles[roleIndex];
      charIndex += deleting ? -1 : 1;
      typedEl.textContent = current.slice(0, charIndex);

      let delay = deleting ? 40 : 80;
      if (!deleting && charIndex === current.length) {
        deleting = true;
        delay = 1800;
      } else if (deleting && charIndex === 0) {
        deleting = false;
        roleIndex = (roleIndex + 1) % roles.length;
        delay = 400;
      }
      setTimeout(tick, delay);
    };
    tick();
  }
}

// ---------- header shadow on scroll ----------
const header = document.getElementById("header");
window.addEventListener("scroll", () => {
  header.classList.toggle("scrolled", window.scrollY > 20);
}, { passive: true });

// ---------- mobile nav ----------
const navToggle = document.getElementById("nav-toggle");
const navMenu = document.getElementById("nav-menu");

navToggle.addEventListener("click", () => {
  const open = navMenu.classList.toggle("show");
  navToggle.classList.toggle("open", open);
  navToggle.setAttribute("aria-expanded", String(open));
});

navMenu.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    navMenu.classList.remove("show");
    navToggle.classList.remove("open");
    navToggle.setAttribute("aria-expanded", "false");
  });
});

// ---------- reveal on scroll (staggered per batch) ----------
const revealObserver = new IntersectionObserver(
  (entries) => {
    let stagger = 0;
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.style.transitionDelay = reduceMotion ? "0s" : `${stagger}s`;
        stagger = Math.min(stagger + 0.08, 0.32);
        entry.target.classList.add("visible");
        revealObserver.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.05, rootMargin: "0px 0px 10% 0px" }
);
document.querySelectorAll(".reveal").forEach((el) => revealObserver.observe(el));

// ---------- animated stat counters ----------
const animateCount = (el) => {
  const target = parseFloat(el.dataset.count);
  const suffix = el.dataset.suffix || "";
  const decimals = (el.dataset.count.split(".")[1] || "").length;
  const duration = 1600;
  const start = performance.now();

  const step = (now) => {
    const progress = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    el.textContent = (target * eased).toFixed(decimals) + suffix;
    if (progress < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
};

const statObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        if (reduceMotion) {
          entry.target.textContent = entry.target.dataset.count + (entry.target.dataset.suffix || "");
        } else {
          animateCount(entry.target);
        }
        statObserver.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.6 }
);
document.querySelectorAll(".stat__value").forEach((el) => statObserver.observe(el));

// ---------- active nav link highlight ----------
const sections = document.querySelectorAll("section[id]");
const navLinks = document.querySelectorAll(".nav__link");

const sectionObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        navLinks.forEach((link) => {
          link.classList.toggle(
            "active-link",
            link.getAttribute("href") === "#" + entry.target.id
          );
        });
      }
    });
  },
  { rootMargin: "-40% 0px -55% 0px" }
);
sections.forEach((section) => sectionObserver.observe(section));

// ---------- footer year ----------
document.getElementById("year").textContent = new Date().getFullYear();

// ---------- hero neural constellation ----------
// The 3D WebGL version lives in assets/js/hero3d.js (loaded as a module).
// It renders into #neural-canvas; if WebGL or the module is unavailable,
// the canvas stays transparent and the CSS aurora background shows through.

// ---------- 3D tilt on cards & hero image ----------
const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

if (canHover && !reduceMotion) {
  document.querySelectorAll("[data-tilt]").forEach((el) => {
    const maxTilt = parseFloat(el.dataset.tiltMax) || 7;
    const lift = el.classList.contains("hero__portrait-tilt") ? 0 : -6;
    let raf = null;

    const applyTilt = (e) => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = null;
        const rect = el.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width - 0.5;
        const py = (e.clientY - rect.top) / rect.height - 0.5;
        el.style.transform =
          `perspective(900px) rotateX(${(-py * maxTilt).toFixed(2)}deg)` +
          ` rotateY(${(px * maxTilt).toFixed(2)}deg)` +
          ` translateY(${lift}px)`;
      });
    };

    el.addEventListener("mouseenter", () => el.classList.add("tilting"));
    el.addEventListener("mousemove", applyTilt);
    el.addEventListener("mouseleave", () => {
      if (raf) cancelAnimationFrame(raf);
      raf = null;
      el.classList.remove("tilting");
      el.style.transform = "";
    });
  });
}

// ---------- glare highlight on tilt cards ----------
if (canHover && !reduceMotion) {
  document.querySelectorAll("[data-tilt]").forEach((el) => {
    const glare = document.createElement("div");
    glare.className = "tilt-glare";
    el.appendChild(glare);
    el.addEventListener("mousemove", (e) => {
      const rect = el.getBoundingClientRect();
      el.style.setProperty("--gx", `${(((e.clientX - rect.left) / rect.width) * 100).toFixed(1)}%`);
      el.style.setProperty("--gy", `${(((e.clientY - rect.top) / rect.height) * 100).toFixed(1)}%`);
    });
  });
}

// ---------- scroll-driven effects (progress bar, hero parallax, timeline draw) ----------
const progressBar = document.getElementById("scroll-progress");
const heroInner = document.querySelector(".hero__inner");
const timeline = document.querySelector(".timeline");
let scrollRaf = null;

const onScroll = () => {
  if (scrollRaf) return;
  scrollRaf = requestAnimationFrame(() => {
    scrollRaf = null;
    const y = window.scrollY;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;

    if (progressBar) {
      progressBar.style.transform = `scaleX(${docHeight > 0 ? y / docHeight : 0})`;
    }

    if (!reduceMotion && heroInner && y < window.innerHeight) {
      // AirPods-style: the hero zooms in, lifts, blurs & fades as you scroll away
      const p = Math.min(y / window.innerHeight, 1);
      const eased = p * p; // accelerate the zoom toward the end
      heroInner.style.transform =
        `translateY(${(y * -0.05).toFixed(1)}px) scale(${(1 + eased * 0.22).toFixed(3)})`;
      heroInner.style.opacity = Math.max(1 - p * 1.35, 0);
      heroInner.style.filter = `blur(${(eased * 8).toFixed(1)}px)`;
    }

    if (timeline) {
      const rect = timeline.getBoundingClientRect();
      const viewH = window.innerHeight;
      const progress = Math.min(Math.max((viewH * 0.75 - rect.top) / rect.height, 0), 1);
      timeline.style.setProperty("--progress", progress.toFixed(3));
    }
  });
};
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

// ---------- cursor glow follower + precise dot ----------
const cursorGlow = document.getElementById("cursor-glow");
const cursorDot = document.getElementById("cursor-dot");
if (cursorGlow && canHover && !reduceMotion) {
  let glowX = 0, glowY = 0, curX = 0, curY = 0;
  let dotX = 0, dotY = 0, dotCurX = 0, dotCurY = 0;
  let glowRaf = null;

  const renderGlow = () => {
    // big soft glow lags well behind for an ambient trail
    curX += (glowX - curX) * 0.12;
    curY += (glowY - curY) * 0.12;
    cursorGlow.style.left = `${curX}px`;
    cursorGlow.style.top = `${curY}px`;

    // precise dot follows quickly, with just a hint of elastic lag
    dotCurX += (dotX - dotCurX) * 0.35;
    dotCurY += (dotY - dotCurY) * 0.35;
    if (cursorDot) {
      cursorDot.style.left = `${dotCurX}px`;
      cursorDot.style.top = `${dotCurY}px`;
    }

    if (
      Math.abs(glowX - curX) > 0.5 || Math.abs(glowY - curY) > 0.5 ||
      Math.abs(dotX - dotCurX) > 0.5 || Math.abs(dotY - dotCurY) > 0.5
    ) {
      glowRaf = requestAnimationFrame(renderGlow);
    } else {
      glowRaf = null;
    }
  };

  window.addEventListener("mousemove", (e) => {
    glowX = e.clientX;
    glowY = e.clientY;
    dotX = e.clientX;
    dotY = e.clientY;
    document.body.classList.add("cursor-active");
    if (!glowRaf) glowRaf = requestAnimationFrame(renderGlow);
  }, { passive: true });

  document.documentElement.addEventListener("mouseleave", () => {
    document.body.classList.remove("cursor-active");
  });

  // grow the dot into a ring over interactive targets
  const interactive = "a, button, [data-tilt], .btn, .marquee, .timeline__tags span, .skill-card__tags span";
  document.querySelectorAll(interactive).forEach((el) => {
    el.addEventListener("mouseenter", () => document.body.classList.add("cursor-hovering"));
    el.addEventListener("mouseleave", () => document.body.classList.remove("cursor-hovering"));
  });
}

// ---------- terminals type a command on hover ----------
if (canHover && !reduceMotion) {
  const hoverCommands = [
    'generate user-stories --sprint 24',
    'create agent "sales-assistant"',
    'schedule meeting --optimize-route',
    'summarize meeting --send-followups',
  ];

  document.querySelectorAll(".feature__terminal").forEach((term, i) => {
    const lastLine = term.querySelector(".feature__terminal-body p:last-child");
    const cursor = lastLine && lastLine.querySelector(".t-cursor");
    if (!cursor) return;

    const typed = document.createElement("span");
    typed.className = "t-typed";
    lastLine.insertBefore(typed, cursor);

    const text = hoverCommands[i % hoverCommands.length];
    let timer = null;
    let pos = 0;

    term.addEventListener("mouseenter", () => {
      clearInterval(timer);
      timer = setInterval(() => {
        pos++;
        typed.textContent = text.slice(0, pos);
        if (pos >= text.length) clearInterval(timer);
      }, 45);
    });

    term.addEventListener("mouseleave", () => {
      clearInterval(timer);
      timer = setInterval(() => {
        pos--;
        typed.textContent = text.slice(0, Math.max(pos, 0));
        if (pos <= 0) clearInterval(timer);
      }, 16);
    });
  });
}

// ---------- magnetic buttons (springy pull + lift) ----------
if (canHover && !reduceMotion) {
  document.querySelectorAll(".btn").forEach((btn) => {
    btn.addEventListener("mousemove", (e) => {
      const rect = btn.getBoundingClientRect();
      const dx = e.clientX - (rect.left + rect.width / 2);
      const dy = e.clientY - (rect.top + rect.height / 2);
      btn.style.transform =
        `translate(${(dx * 0.25).toFixed(1)}px, ${(dy * 0.4).toFixed(1)}px) scale(1.06)`;
    });
    btn.addEventListener("mouseleave", () => {
      btn.style.transform = "";
    });
  });
}
