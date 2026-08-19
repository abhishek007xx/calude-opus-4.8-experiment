/* ==========================================================================
   NEON ABYSS — core/ui.js
   Browser systems: media loader · custom cursor · live clock/telemetry ·
   cinematic preloader sequence. Framework-free, dependency-light.
   ========================================================================== */

import { IMAGES, VIDEOS, FALLBACK } from "../data/assets.js";

/* -------------------------------------------------------------------------
   MEDIA — assign background images (with fallback) and lazy-load videos
   ------------------------------------------------------------------------- */
export function loadMedia() {
    // images -> background-image on [data-img]
    document.querySelectorAll("[data-img]").forEach((el) => {
        const key = el.getAttribute("data-img");
        const url = IMAGES[key];
        const fallback = FALLBACK[key] || FALLBACK.default;

        // paint fallback immediately so nothing is ever a blank box
        el.style.backgroundImage = fallback;

        if (!url) return;
        const img = new Image();
        img.decoding = "async";
        img.onload = () => {
            // layer the photo on top of the fallback gradient
            el.style.backgroundImage = `url("${url}"), ${fallback}`;
            el.classList.add("img-loaded");
        };
        img.onerror = () => {
            /* keep gradient fallback */
        };
        img.src = url;
    });

    // archive preview images preloaded for instant hover
    const preloadArchive = {};
    ["human", "machine", "signal", "void", "unknown"].forEach((k) => {
        const url = IMAGES["arch_" + k];
        if (!url) return;
        const i = new Image();
        i.src = url;
        preloadArchive[k] = url;
    });
    window.__ARCHIVE_IMAGES__ = preloadArchive;

    // videos -> lazy attach source when near viewport
    const videoEls = document.querySelectorAll("[data-video]");
    const attach = (el) => {
        const key = el.getAttribute("data-video");
        const list = VIDEOS[key];
        if (!list || el.dataset.loaded) return;
        el.dataset.loaded = "1";

        const isVideoTag = el.tagName === "VIDEO";
        let target = el;
        if (!isVideoTag) {
            // gallery uses a <div data-video> wrapper — inject a <video>
            target = document.createElement("video");
            target.muted = true;
            target.loop = true;
            target.autoplay = true;
            target.playsInline = true;
            target.setAttribute("preload", "metadata");
            el.appendChild(target);
        }

        let idx = 0;
        const tryNext = () => {
            if (idx >= list.length) return; // exhausted — leave dark bg
            target.src = list[idx++];
            target.play?.().catch(() => { });
        };
        target.addEventListener("error", tryNext);
        tryNext();
    };

    if ("IntersectionObserver" in window) {
        const io = new IntersectionObserver(
            (entries, obs) => {
                entries.forEach((e) => {
                    if (e.isIntersecting) {
                        attach(e.target);
                        obs.unobserve(e.target);
                    }
                });
            },
            { rootMargin: "200px" }
        );
        videoEls.forEach((el) => io.observe(el));
    } else {
        videoEls.forEach(attach);
    }
}

/* -------------------------------------------------------------------------
   CUSTOM CURSOR — lerped dot + expanding labelled ring
   ------------------------------------------------------------------------- */
export function initCursor() {
    const isTouch =
        window.matchMedia("(hover: none)").matches ||
        "ontouchstart" in window ||
        navigator.maxTouchPoints > 0;

    if (isTouch) {
        document.body.classList.add("no-cursor");
        return;
    }

    const cursor = document.getElementById("cursor");
    const label = cursor.querySelector(".cursor__label");
    if (!cursor) return;

    const dot = { x: innerWidth / 2, y: innerHeight / 2 };
    const ring = { x: dot.x, y: dot.y };
    const dotEl = cursor.querySelector(".cursor__dot");
    const ringEl = cursor.querySelector(".cursor__ring");

    let mx = dot.x;
    let my = dot.y;

    addEventListener(
        "mousemove",
        (e) => {
            mx = e.clientX;
            my = e.clientY;
        },
        { passive: true }
    );

    addEventListener("mousedown", () => document.body.classList.add("cursor-down"));
    addEventListener("mouseup", () => document.body.classList.remove("cursor-down"));

    const raf = () => {
        // dot is snappy, ring trails with easing
        dot.x += (mx - dot.x) * 0.9;
        dot.y += (my - dot.y) * 0.9;
        ring.x += (mx - ring.x) * 0.18;
        ring.y += (my - ring.y) * 0.18;

        dotEl.style.transform = `translate(${dot.x}px, ${dot.y}px) translate(-50%, -50%)`;
        ringEl.style.transform = `translate(${ring.x}px, ${ring.y}px) translate(-50%, -50%)`;
        label.style.transform = `translate(${ring.x}px, ${ring.y}px) translate(-50%, -50%)`;
        requestAnimationFrame(raf);
    };
    requestAnimationFrame(raf);

    // delegate hover state for anything with [data-cursor] or interactive tags
    const hoverSel = "a, button, [data-cursor], .arow, .gitem, .human__figure";
    document.querySelectorAll(hoverSel).forEach((el) => {
        el.addEventListener("mouseenter", () => {
            document.body.classList.add("cursor-hover");
            label.textContent = el.getAttribute("data-cursor") || "";
        });
        el.addEventListener("mouseleave", () => {
            document.body.classList.remove("cursor-hover");
            label.textContent = "";
        });
    });

    document.body.classList.add("cursor-ready");
}

/* -------------------------------------------------------------------------
   LIVE CLOCK + telemetry counters
   ------------------------------------------------------------------------- */
export function initClock() {
    const clockEl = document.querySelector("[data-clock]");
    const pad = (n) => String(n).padStart(2, "0");
    const tick = () => {
        const d = new Date();
        if (clockEl)
            clockEl.textContent = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(
                d.getSeconds()
            )}`;
    };
    tick();
    setInterval(tick, 1000);
}

/* -------------------------------------------------------------------------
   PRELOADER — black → tiny light → grow → hand off. Returns a Promise.
   Uses GSAP if available; otherwise a graceful CSS/JS fallback.
   ------------------------------------------------------------------------- */
export function runPreloader(gsap) {
    return new Promise((resolve) => {
        const pre = document.getElementById("preloader");
        const light = pre?.querySelector(".pre__light");
        const meta = pre?.querySelector(".pre__meta");
        const countEl = pre?.querySelector("[data-pre-count]");
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

        if (!pre) return resolve();

        // count 000 -> 100
        let n = 0;
        const dur = reduce ? 300 : 1700;
        const start = performance.now();
        const counter = (t) => {
            const p = Math.min((t - start) / dur, 1);
            n = Math.floor(p * 100);
            if (countEl) countEl.textContent = String(n).padStart(3, "0");
            if (p < 1) requestAnimationFrame(counter);
        };
        requestAnimationFrame(counter);

        if (reduce || !gsap) {
            // simple fade
            if (light) light.style.opacity = "1";
            if (meta) meta.style.opacity = "1";
            setTimeout(() => {
                pre.classList.add("is-done");
                setTimeout(resolve, 400);
            }, dur + 200);
            return;
        }

        const tl = gsap.timeline({
            onComplete: () => {
                pre.classList.add("is-done");
                setTimeout(resolve, 500);
            },
        });

        tl.to(meta, { opacity: 1, duration: 0.8 }, 0.1)
            // tiny light appears
            .to(
                light,
                { opacity: 1, scale: 1, duration: 0.9, ease: "power2.out" },
                0.2
            )
            // light pulses / grows with a cyan bloom
            .to(
                light,
                {
                    boxShadow: "0 0 60px 12px rgba(120,234,255,0.55)",
                    scale: 2.4,
                    duration: 1.1,
                    ease: "power2.inOut",
                },
                0.9
            )
            // bloom expands to fill, then we cut to the hero underneath
            .to(
                light,
                {
                    scale: 60,
                    opacity: 1,
                    boxShadow: "0 0 200px 80px rgba(120,234,255,0.25)",
                    duration: 1.0,
                    ease: "power3.in",
                },
                1.7
            )
            .to(meta, { opacity: 0, duration: 0.4 }, 1.7)
            .to(pre, { opacity: 0, duration: 0.7, ease: "power2.out" }, 2.3);
    });
}
