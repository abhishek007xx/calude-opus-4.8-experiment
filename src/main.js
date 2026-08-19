/* ==========================================================================
   NEON ABYSS — main.js
   Orchestration: smooth scroll (Lenis) + GSAP ScrollTrigger choreography,
   cinematic hero reveal, per-section motion, section-to-section transitions,
   horizontal gallery, archive hover, live level/scroll indicators.
   ========================================================================== */

import { gsap } from "gsap";
import ScrollTrigger from "gsap/ScrollTrigger";
import Lenis from "lenis";

import {
    loadMedia,
    initCursor,
    initClock,
    runPreloader,
} from "./core/ui.js";
import { initSignal } from "./webgl/signal.js";
import { initAbyssHero } from "./webgl/abyssHero.js";
import {
    createAmbient,
    mountAudioToggle,
    initScramble,
    initMagnetic,
} from "./core/enhance.js";

gsap.registerPlugin(ScrollTrigger);

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// module-level handles so scroll indicators can drive audio + shader
let ambient = null;
let heroFX = null;


/* -------------------------------------------------------------------------
   Helper: split a [data-split] element into per-character spans
   ------------------------------------------------------------------------- */
function splitChars(el) {
    const text = el.textContent;
    el.textContent = "";
    const frag = document.createDocumentFragment();
    [...text].forEach((ch) => {
        const span = document.createElement("span");
        span.className = "char";
        span.textContent = ch === " " ? "\u00A0" : ch;
        frag.appendChild(span);
    });
    el.appendChild(frag);
    return el.querySelectorAll(".char");
}

/* -------------------------------------------------------------------------
   SMOOTH SCROLL (Lenis) synced to GSAP ticker + ScrollTrigger
   ------------------------------------------------------------------------- */
function initSmoothScroll() {
    if (reduceMotion) return null;
    const lenis = new Lenis({
        duration: 1.15,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        touchMultiplier: 1.5,
    });

    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);

    // in-page anchor links routed through Lenis
    document.querySelectorAll('a[href^="#"]').forEach((a) => {
        a.addEventListener("click", (e) => {
            const id = a.getAttribute("href");
            if (id.length > 1) {
                e.preventDefault();
                lenis.scrollTo(id, { offset: 0, duration: 1.6 });
            }
        });
    });

    return lenis;
}

/* -------------------------------------------------------------------------
   HERO reveal timeline (runs after preloader resolves)
   ------------------------------------------------------------------------- */
function revealHero() {
    const env = document.querySelector(".hero__env");
    const glow = document.querySelector(".hero__glow");
    const neon = splitChars(document.querySelector(".hero__word--back"));
    const abyss = splitChars(document.querySelector(".hero__word--front"));
    const marks = document.querySelectorAll(".hero .mark");
    const scroll = document.querySelector(".hero__scroll");

    // enable persistent UI + grain now
    document.body.classList.add("ui-on", "grain-on");

    if (reduceMotion) {
        gsap.set([env, glow], { opacity: 1, scale: 1 });
        gsap.set([...neon, ...abyss], { y: 0, rotate: 0, opacity: 1 });
        gsap.set([...marks, scroll], { opacity: 1 });
        return;
    }

    const tl = gsap.timeline();
    tl.to(glow, { opacity: 1, scale: 1, duration: 2.2, ease: "power2.out" }, 0)
        .to(
            env,
            { opacity: 1, scale: 1, duration: 2.6, ease: "power2.out" },
            0.2
        )
        .to(
            neon,
            {
                y: 0,
                rotate: 0,
                opacity: 1,
                duration: 1.4,
                ease: "power4.out",
                stagger: 0.05,
            },
            0.6
        )
        .to(
            abyss,
            {
                y: 0,
                rotate: 0,
                opacity: 1,
                duration: 1.4,
                ease: "power4.out",
                stagger: 0.06,
            },
            0.9
        )
        .to(marks, { opacity: 1, duration: 1.2, stagger: 0.15 }, 1.6)
        .to(scroll, { opacity: 1, duration: 1 }, 2);
}

/* -------------------------------------------------------------------------
   Generic reveal for [data-reveal] elements
   ------------------------------------------------------------------------- */
function initReveals() {
    gsap.utils.toArray("[data-reveal]").forEach((el) => {
        gsap.to(el, {
            opacity: 1,
            y: 0,
            duration: 1.1,
            ease: "power3.out",
            scrollTrigger: {
                trigger: el,
                start: "top 88%",
                toggleActions: "play none none reverse",
            },
        });
    });

    // split-char reveal for the giant HUMAN word
    const human = document.querySelector(".human__giant");
    if (human) {
        const chars = splitChars(human);
        gsap.to(chars, {
            y: 0,
            opacity: 1,
            duration: 1.2,
            ease: "power4.out",
            stagger: 0.05,
            scrollTrigger: { trigger: human, start: "top 85%" },
        });
    }
}

/* -------------------------------------------------------------------------
   Parallax on [data-parallax] + section-specific scroll effects
   ------------------------------------------------------------------------- */
function initSectionMotion() {
    // generic parallax layers
    gsap.utils.toArray("[data-parallax]").forEach((el) => {
        const depth = parseFloat(el.getAttribute("data-parallax")) || 0.2;
        gsap.to(el, {
            yPercent: -depth * 100,
            ease: "none",
            scrollTrigger: {
                trigger: el.closest(".section") || el,
                start: "top bottom",
                end: "bottom top",
                scrub: true,
            },
        });
    });

    // DESCENT — the big words scale + the bg drifts up as you descend
    const descentHead = document.querySelector(".descent__head");
    if (descentHead) {
        gsap.fromTo(
            descentHead,
            { scale: 0.82 },
            {
                scale: 1.05,
                ease: "none",
                scrollTrigger: {
                    trigger: ".descent",
                    start: "top bottom",
                    end: "bottom top",
                    scrub: true,
                },
            }
        );
    }

    // HUMAN — image slow zoom-out reveal
    const humanImg = document.querySelector(".human__img");
    if (humanImg) {
        gsap.to(humanImg, {
            scale: 1,
            ease: "none",
            scrollTrigger: {
                trigger: ".human",
                start: "top bottom",
                end: "bottom top",
                scrub: true,
            },
        });
    }

    // FILM — parallax push on the video
    const filmVid = document.querySelector(".film__video");
    if (filmVid) {
        gsap.to(filmVid, {
            scale: 1.2,
            ease: "none",
            scrollTrigger: {
                trigger: ".film",
                start: "top bottom",
                end: "bottom top",
                scrub: true,
            },
        });
    }

    // EDITORIAL — images drift within their frames
    gsap.utils.toArray(".edit__img").forEach((img, i) => {
        gsap.to(img, {
            yPercent: i % 2 === 0 ? -12 : -6,
            scale: 1,
            ease: "none",
            scrollTrigger: {
                trigger: img.closest(".edit__fig"),
                start: "top bottom",
                end: "bottom top",
                scrub: true,
            },
        });
    });
}

/* -------------------------------------------------------------------------
   SECTION 09 — THE ABYSS: something emerges from the dark
   ------------------------------------------------------------------------- */
function initAbyss() {
    const emerge = document.querySelector(".abyss__emerge");
    const whisper = document.querySelector(".abyss__whisper");
    if (!emerge) return;

    gsap.to(emerge, {
        opacity: 0.9,
        scale: 1.1,
        ease: "none",
        scrollTrigger: {
            trigger: ".abyss",
            start: "top top",
            end: "bottom bottom",
            scrub: true,
        },
    });

    if (whisper) {
        gsap.to(whisper, {
            opacity: 1,
            y: 0,
            scrollTrigger: { trigger: ".abyss", start: "60% center" },
        });
    }
}

/* -------------------------------------------------------------------------
   SECTION 08 — MOTION GALLERY: horizontal scroll pinned
   ------------------------------------------------------------------------- */
function initGallery() {
    if (reduceMotion) return;
    const section = document.querySelector(".gallery");
    const track = document.querySelector("[data-gallery-track]");
    if (!section || !track) return;

    const getScrollX = () => track.scrollWidth - window.innerWidth;

    gsap.to(track, {
        x: () => -getScrollX(),
        ease: "none",
        scrollTrigger: {
            trigger: section,
            start: "top top",
            end: () => "+=" + getScrollX(),
            pin: true,
            scrub: 1,
            invalidateOnRefresh: true,
            anticipatePin: 1,
        },
    });
}

/* -------------------------------------------------------------------------
   SECTION 05 — chrome object: hook scroll progress into the WebGL module
   Loaded dynamically so Three.js only downloads if WebGL is supported.
   ------------------------------------------------------------------------- */
async function initMachine() {
    const canvas = document.querySelector("[data-chrome]");
    if (!canvas) return;

    // WebGL support check on a THROWAWAY canvas so we don't pre-bind a context
    // to the real one (which would make Three.js ignore antialias/alpha options)
    const probe = document.createElement("canvas");
    const gl =
        probe.getContext("webgl2") || probe.getContext("webgl");
    if (!gl) {
        // fallback: a dark radial glow so the section still reads intentionally
        canvas.parentElement.style.background =
            "radial-gradient(circle at 50% 45%, #12181c, #030303 70%)";
        return;
    }


    try {
        const { initChrome } = await import("./webgl/chrome.js");
        const chrome = initChrome(canvas);
        if (chrome && !reduceMotion) {
            ScrollTrigger.create({
                trigger: ".machine",
                start: "top bottom",
                end: "bottom top",
                scrub: true,
                onUpdate: (self) => chrome.setScroll(self.progress),
            });
            // keep sizing correct after pins/layout settle
            ScrollTrigger.addEventListener("refresh", () => chrome.resize());
        }
    } catch (err) {
        console.warn("Chrome object failed to load:", err);
        canvas.parentElement.style.background =
            "radial-gradient(circle at 50% 45%, #12181c, #030303 70%)";
    }
}

/* -------------------------------------------------------------------------
   SECTION 10 — ARCHIVE: hover reveals corresponding media
   ------------------------------------------------------------------------- */
function initArchive() {
    const archive = document.querySelector(".archive");
    const previewImg = document.querySelector("[data-arch-img]");
    const rows = document.querySelectorAll(".arow");
    if (!archive || !previewImg) return;

    const imgs = window.__ARCHIVE_IMAGES__ || {};

    rows.forEach((row) => {
        const key = row.getAttribute("data-arch");
        row.addEventListener("mouseenter", () => {
            rows.forEach((r) => r.classList.remove("is-active"));
            row.classList.add("is-active");
            const url = imgs[key];
            if (url) {
                previewImg.style.backgroundImage = `url("${url}")`;
                archive.classList.add("has-preview");
            }
        });
    });

    archive.addEventListener("mouseleave", () => {
        rows.forEach((r) => r.classList.remove("is-active"));
        archive.classList.remove("has-preview");
    });
}

/* -------------------------------------------------------------------------
   PERSISTENT INDICATORS: level rail + scroll % + active nav
   ------------------------------------------------------------------------- */
function initIndicators() {
    const levelEl = document.querySelector("[data-level]");
    const nameEl = document.querySelector("[data-level-name]");
    const fillEl = document.querySelector("[data-rail-fill]");
    const pctEl = document.querySelector("[data-scroll-pct]");
    const menuIdx = document.querySelector(".topbar__menu-idx");

    // per-section level update
    gsap.utils.toArray(".section[data-level]").forEach((sec) => {
        ScrollTrigger.create({
            trigger: sec,
            start: "top center",
            end: "bottom center",
            onToggle: (self) => {
                if (self.isActive) {
                    const lvl = sec.getAttribute("data-level");
                    const nm = sec.getAttribute("data-level-name");
                    if (levelEl) levelEl.textContent = "LEVEL " + lvl;
                    if (nameEl) nameEl.textContent = nm;
                    if (menuIdx) menuIdx.textContent = lvl + " / 06";
                }
            },
        });
    });

    // global scroll progress -> rail fill + telemetry %
    ScrollTrigger.create({
        start: 0,
        end: "max",
        onUpdate: (self) => {
            const p = self.progress;
            if (fillEl) fillEl.style.height = (p * 100).toFixed(1) + "%";
            if (pctEl) pctEl.textContent = String(Math.round(p * 100)).padStart(3, "0");

            // the descent drives the whole environment: sound opens up and
            // the hero portal accelerates the deeper you go
            if (ambient) ambient.setLevel(p);
            if (heroFX) heroFX.setScroll(Math.min(p * 2.2, 1));
        },
    });
}


/* -------------------------------------------------------------------------
   SECTION TRANSITIONS: fade section backgrounds into black at their seams
   so the whole page reads as one continuous descent.
   ------------------------------------------------------------------------- */
function initTransitions() {
    if (reduceMotion) return;

    // subtle fade-up entrance for each major section wrapper
    gsap.utils.toArray(".section").forEach((sec) => {
        if (sec.classList.contains("hero")) return;
        gsap.fromTo(
            sec,
            { autoAlpha: 0.35 },
            {
                autoAlpha: 1,
                ease: "none",
                scrollTrigger: {
                    trigger: sec,
                    start: "top 92%",
                    end: "top 55%",
                    scrub: true,
                },
            }
        );
    });
}

/* -------------------------------------------------------------------------
   LIVE SHADER HERO — the generative "abyss portal". Replaces the static
   image when WebGL is available; otherwise the image fallback remains.
   ------------------------------------------------------------------------- */
function initHeroShader() {
    const canvas = document.querySelector("[data-abyss]");
    if (!canvas) return;

    const probe = document.createElement("canvas");
    const supported =
        probe.getContext("webgl2") || probe.getContext("webgl");
    if (!supported) return; // keep the static image fallback

    heroFX = initAbyssHero(canvas);
    if (!heroFX) return;

    document.body.classList.add("shader-on");
    heroFX.reveal();
}

/* -------------------------------------------------------------------------
   ENTER GATE — one meaningful click that (a) satisfies audio autoplay
   policy and switches ambient sound on, and (b) triggers the descent.
   Returns a Promise that resolves once the gate is dismissed.
   ------------------------------------------------------------------------- */
function waitForEnter() {
    return new Promise((resolve) => {
        const gate = document.getElementById("enter-gate");
        const btn = gate?.querySelector("[data-enter]");
        if (!gate || !btn) return resolve();

        let done = false;
        const enter = async () => {
            if (done) return;
            done = true;

            // turn ambient sound on within the user gesture (autoplay-safe)
            try {
                if (ambient && !ambient.enabled) {
                    const on = await ambient.toggle();
                    const at = document.getElementById("audio-toggle");
                    if (on && at) {
                        at.classList.add("is-on");
                        const lbl = at.querySelector(".audio-toggle__label");
                        if (lbl) lbl.textContent = "SOUND ON";
                    }
                }
            } catch (e) {
                /* audio optional */
            }

            gate.classList.add("is-gone");
            setTimeout(() => gate.remove(), 1300);
            resolve();
        };

        btn.addEventListener("click", enter);
        // allow keyboard entry too
        addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") enter();
        });
    });
}

/* -------------------------------------------------------------------------
   BOOT SEQUENCE
   ------------------------------------------------------------------------- */
async function boot() {
    // paint media + start ambient systems immediately (behind the gate)
    loadMedia();
    initClock();
    initSignal(document.querySelector("[data-signal]"));

    // build the (muted) audio engine + its toggle, wire signature interactions
    ambient = createAmbient();
    mountAudioToggle(ambient);
    initCursor();       // cursor must work on the gate + toggle
    initMagnetic();     // magnetize the ENTER button
    initScramble();     // decode the gate's eyebrow label

    // wait for the user to ENTER (unlocks sound), then play the preloader
    await waitForEnter();
    await runPreloader(gsap);

    document.body.classList.remove("is-loading");

    initSmoothScroll();

    initHeroShader();   // living portal (or static fallback)
    revealHero();
    initReveals();
    initSectionMotion();
    initGallery();
    initAbyss();
    initArchive();
    initIndicators();
    initTransitions();
    initMachine();

    // let everything settle, then recalc trigger positions
    requestAnimationFrame(() => ScrollTrigger.refresh());
    setTimeout(() => ScrollTrigger.refresh(), 1200);
}


if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
} else {
    boot();
}

// keep triggers accurate once fonts finish loading (metrics shift)
if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => ScrollTrigger.refresh());
}
