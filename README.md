# Aman Kumar — Portfolio

Personal portfolio of **Aman Kumar**, AI/ML Engineer — LLM evaluation and benchmarking, production-grade AI platforms, multi-agent systems, and enterprise RAG.

**Live site:** [amanastel.github.io](https://amanastel.github.io)

## Design

- One scroll-driven WebGL scene (Three.js): a single particle system that morphs between an agent graph, a neural network, a Pass@5 matrix, a data-flow helix, and an embedding space as you move through the page
- GSAP ScrollTrigger choreography: word-by-word headline reveals, cards that tilt in, a portrait wipe, a timeline that fills as you read, and a pinned horizontal project track on wide screens
- Lenis smooth scrolling on desktop
- An original holographic AI core: an energy core in a wireframe lattice with dashed rings, an orbiting particle shell and six data streams, one per project. It follows the pointer, pulses when tapped, speeds up as you scroll, and lights the stream of the project you select
- An interactive demo for every project: run the benchmark pipeline, follow a requirement through the SDLC agents, query the RAG store, route requests through the supervisor, re-plan a meeting around travel time, and play a meeting through the assistant
- A simulated Pass@5 evaluation run with a documented-results view, and a live terminal for browsing repositories by topic
- The 3D scene responds to touch and mouse: tap or click to send a signal through it, drag to turn it. On phones and tablets each formation gets its own stage
- Custom SVG icons that draw themselves, and focus cards that open to show where the work was done
- Self-hosted fonts and libraries: the page makes no third-party requests
- Responsive, keyboard accessible, and fully readable with reduced motion or without WebGL

## Stack

HTML, CSS, and vanilla JavaScript, deployed with GitHub Pages. Push to `master` and it is live.

The only built file is the 3D scene. After editing `src/scene.js`, rebuild it:

```
npm install three esbuild
npx esbuild src/scene.js --bundle --minify --format=iife --outfile=assets/js/scene.min.js
```

## Structure

```
index.html
assets/css/portfolio.css
assets/js/portfolio.js      # interactions and scroll choreography
assets/js/scene.min.js      # bundled 3D scene (built from src/scene.js)
assets/vendor/              # GSAP, ScrollTrigger, Lenis
assets/fonts/               # self-hosted fonts (SIL Open Font License)
assets/img/                 # portrait crops and favicon
assets/pdf/                 # resume
src/scene.js                # 3D scene source
.claude/agents/             # portfolio design review agent
```

## Design review

`.claude/agents/portfolio-design-reviewer.md` defines a review agent that renders the site at three
sizes, scores it across ten categories, and passes or fails it. Run it before merging visual changes.

## 📬 Contact

- **Email:** [amankumar.ak0012@gmail.com](mailto:amankumar.ak0012@gmail.com)
- **LinkedIn:** [linkedin.com/in/amanastel](https://www.linkedin.com/in/amanastel/)
- **GitHub:** [github.com/Amanastel](https://github.com/Amanastel)
