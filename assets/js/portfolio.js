/* ============================================================
   Aman Kumar — portfolio interactions
   ============================================================ */

// ---------- typing effect ----------
const roles = [
  "AI platforms.",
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

// ---------- neural network canvas (hero background) ----------
const canvas = document.getElementById("neural-canvas");

if (canvas && !reduceMotion) {
  const ctx = canvas.getContext("2d");
  const mouse = { x: null, y: null };
  let nodes = [];
  let width = 0;
  let height = 0;
  let dpr = 1;

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.offsetWidth;
    height = canvas.offsetHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const count = Math.min(90, Math.floor((width * height) / 16000));
    nodes = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.35,
      r: 1 + Math.random() * 1.6,
    }));
  };

  const LINK_DIST = 130;
  const MOUSE_DIST = 180;

  const draw = () => {
    ctx.clearRect(0, 0, width, height);

    for (const n of nodes) {
      n.x += n.vx;
      n.y += n.vy;
      if (n.x < 0 || n.x > width) n.vx *= -1;
      if (n.y < 0 || n.y > height) n.vy *= -1;
    }

    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (dist < LINK_DIST) {
          ctx.strokeStyle = `rgba(168, 85, 247, ${0.16 * (1 - dist / LINK_DIST)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }

    for (const n of nodes) {
      let glow = 0.35;
      if (mouse.x !== null) {
        const dm = Math.hypot(n.x - mouse.x, n.y - mouse.y);
        if (dm < MOUSE_DIST) {
          glow = 0.35 + 0.55 * (1 - dm / MOUSE_DIST);
          ctx.strokeStyle = `rgba(52, 211, 153, ${0.3 * (1 - dm / MOUSE_DIST)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(n.x, n.y);
          ctx.lineTo(mouse.x, mouse.y);
          ctx.stroke();
        }
      }
      ctx.fillStyle = `rgba(34, 211, 238, ${glow})`;
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
      ctx.fill();
    }

    requestAnimationFrame(draw);
  };

  const hero = canvas.parentElement;
  hero.addEventListener("mousemove", (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
  });
  hero.addEventListener("mouseleave", () => {
    mouse.x = null;
    mouse.y = null;
  });

  window.addEventListener("resize", resize, { passive: true });
  resize();
  requestAnimationFrame(draw);
}

// ---------- 3D tilt on cards & hero image ----------
const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

if (canHover && !reduceMotion) {
  document.querySelectorAll("[data-tilt]").forEach((el) => {
    const maxTilt = parseFloat(el.dataset.tiltMax) || 7;
    const lift = el.classList.contains("hero__img-wrap") ? 0 : -6;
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
const heroContent = document.querySelector(".hero__content");
const heroVisual = document.querySelector(".hero__visual");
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

    if (!reduceMotion && y < window.innerHeight) {
      // hero drifts up & fades slightly as you scroll past it
      if (heroContent) {
        heroContent.style.transform = `translateY(${y * 0.18}px)`;
        heroContent.style.opacity = Math.max(1 - y / 700, 0);
      }
      if (heroVisual) {
        heroVisual.style.transform = `translateY(${y * 0.1}px)`;
        heroVisual.style.opacity = Math.max(1 - y / 800, 0);
      }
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

// ---------- cursor glow follower ----------
const cursorGlow = document.getElementById("cursor-glow");
if (cursorGlow && canHover && !reduceMotion) {
  let glowX = 0, glowY = 0, curX = 0, curY = 0;
  let glowRaf = null;

  const renderGlow = () => {
    curX += (glowX - curX) * 0.12;
    curY += (glowY - curY) * 0.12;
    cursorGlow.style.left = `${curX}px`;
    cursorGlow.style.top = `${curY}px`;
    if (Math.abs(glowX - curX) > 0.5 || Math.abs(glowY - curY) > 0.5) {
      glowRaf = requestAnimationFrame(renderGlow);
    } else {
      glowRaf = null;
    }
  };

  window.addEventListener("mousemove", (e) => {
    glowX = e.clientX;
    glowY = e.clientY;
    document.body.classList.add("cursor-active");
    if (!glowRaf) glowRaf = requestAnimationFrame(renderGlow);
  }, { passive: true });

  document.documentElement.addEventListener("mouseleave", () => {
    document.body.classList.remove("cursor-active");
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

// ---------- magnetic buttons ----------
if (canHover && !reduceMotion) {
  document.querySelectorAll(".btn").forEach((btn) => {
    btn.addEventListener("mousemove", (e) => {
      const rect = btn.getBoundingClientRect();
      const dx = e.clientX - (rect.left + rect.width / 2);
      const dy = e.clientY - (rect.top + rect.height / 2);
      btn.style.transform = `translate(${dx * 0.15}px, ${dy * 0.25}px)`;
    });
    btn.addEventListener("mouseleave", () => {
      btn.style.transform = "";
    });
  });
}
