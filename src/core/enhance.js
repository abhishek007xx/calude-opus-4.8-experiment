/* ==========================================================================
   NEON ABYSS — core/enhance.js
   Signature interactions that push the piece toward award-tier:
     1) AmbientEngine  — generative Web Audio drone that "breathes" and opens
        up as you descend. Two detuned oscillators + slow filter sweep + a
        soft heartbeat sub. Starts muted; user toggles it on (autoplay-safe).
     2) initScramble   — technical labels "decode" like an incoming signal
        the first time they enter view (glitch charset -> real text).
     3) initMagnetic   — nav/among small targets gently magnetize to cursor.
   All optional, all defensive — nothing here can break the core experience.
   ========================================================================== */

/* -------------------------------------------------------------------------
   1) AMBIENT AUDIO ENGINE
   ------------------------------------------------------------------------- */
export function createAmbient() {
    let ctx = null;
    let master = null;
    let filter = null;
    let voices = [];
    let lfo = null;
    let pulseTimer = 0;
    let enabled = false;
    let level = 0; // descent 0..1 -> opens the filter + lifts gain

    function build() {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        ctx = new AC();

        master = ctx.createGain();
        master.gain.value = 0.0001;
        master.connect(ctx.destination);

        // gentle low-pass that opens as you descend
        filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = 320;
        filter.Q.value = 0.7;
        filter.connect(master);

        // a soft reverb-ish shimmer via a short feedback delay
        const delay = ctx.createDelay();
        delay.delayTime.value = 0.33;
        const fb = ctx.createGain();
        fb.gain.value = 0.35;
        delay.connect(fb);
        fb.connect(delay);
        delay.connect(master);
        filter.connect(delay);

        // two detuned drone voices — a minor-second apart for unease
        const freqs = [55, 55 * 1.5, 82.4]; // A1, E2-ish, E2
        const detunes = [-6, +7, +3];
        voices = freqs.map((f, i) => {
            const o = ctx.createOscillator();
            o.type = i === 2 ? "triangle" : "sawtooth";
            o.frequency.value = f;
            o.detune.value = detunes[i];
            const g = ctx.createGain();
            g.gain.value = i === 2 ? 0.12 : 0.08;
            o.connect(g);
            g.connect(filter);
            o.start();
            return { o, g };
        });

        // slow LFO breathing on master gain
        lfo = ctx.createOscillator();
        lfo.frequency.value = 0.08;
        const lfoGain = ctx.createGain();
        lfoGain.gain.value = 0.02;
        lfo.connect(lfoGain);
        lfoGain.connect(master.gain);
        lfo.start();

        return true;
    }

    // soft heartbeat sub every few seconds
    function beat() {
        if (!ctx || !enabled) return;
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = "sine";
        o.frequency.value = 42;
        g.gain.value = 0;
        o.connect(g);
        g.connect(master);
        const now = ctx.currentTime;
        g.gain.linearRampToValueAtTime(0.18 + level * 0.12, now + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
        o.start(now);
        o.stop(now + 1.0);
    }

    return {
        get enabled() {
            return enabled;
        },
        async toggle() {
            if (!ctx && !build()) return false;
            if (ctx.state === "suspended") await ctx.resume();
            enabled = !enabled;
            const now = ctx.currentTime;
            master.gain.cancelScheduledValues(now);
            master.gain.linearRampToValueAtTime(
                enabled ? 0.16 : 0.0001,
                now + (enabled ? 2.5 : 0.6)
            );
            if (enabled) {
                clearInterval(pulseTimer);
                pulseTimer = setInterval(beat, 3400);
            } else {
                clearInterval(pulseTimer);
            }
            return enabled;
        },
        // descent progress opens the timbre up
        setLevel(p) {
            level = p;
            if (!ctx || !enabled) return;
            const now = ctx.currentTime;
            filter.frequency.linearRampToValueAtTime(320 + p * 2600, now + 0.4);
            voices.forEach((v, i) => {
                v.o.detune.linearRampToValueAtTime(
                    (i === 0 ? -6 : i === 1 ? 7 : 3) + p * 14,
                    now + 0.4
                );
            });
        },
    };
}

/* -------------------------------------------------------------------------
   AUDIO TOGGLE UI (equalizer bars) — injected, wired to the engine
   ------------------------------------------------------------------------- */
export function mountAudioToggle(ambient) {
    const btn = document.createElement("button");
    btn.id = "audio-toggle";
    btn.className = "ui-fade";
    btn.setAttribute("aria-label", "Toggle ambient sound");
    btn.setAttribute("data-cursor", "SOUND");
    btn.innerHTML =
        '<span class="eq"><i></i><i></i><i></i><i></i></span>' +
        '<span class="audio-toggle__label">SOUND&nbsp;OFF</span>';
    document.body.appendChild(btn);

    btn.addEventListener("click", async () => {
        const on = await ambient.toggle();
        btn.classList.toggle("is-on", on);
        btn.querySelector(".audio-toggle__label").textContent = on
            ? "SOUND ON"
            : "SOUND OFF";
    });
    return btn;
}

/* -------------------------------------------------------------------------
   2) DECODING TEXT SCRAMBLE
   ------------------------------------------------------------------------- */
const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#*<>_—.";

function scrambleOnce(el, done) {
    const original = el.dataset.decodeText;
    const chars = [...original];
    let frame = 0;
    const total = 22 + chars.length * 2;

    const tick = () => {
        const progress = frame / total;
        const revealCount = Math.floor(progress * chars.length);
        let out = "";
        for (let i = 0; i < chars.length; i++) {
            if (chars[i] === " " || chars[i] === "\u00A0") {
                out += chars[i];
            } else if (i < revealCount) {
                out += chars[i];
            } else {
                out += GLYPHS[(Math.random() * GLYPHS.length) | 0];
            }
        }
        el.textContent = out;
        frame++;
        if (frame <= total) requestAnimationFrame(tick);
        else {
            el.textContent = original;
            done && done();
        }
    };
    tick();
}

export function initScramble() {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const targets = document.querySelectorAll("[data-decode]");
    if (!targets.length) return;

    targets.forEach((el) => {
        // preserve real text; skip if it wraps other elements
        if (!el.dataset.decodeText) el.dataset.decodeText = el.textContent.trim();
    });

    if (reduce) return;

    const io = new IntersectionObserver(
        (entries) => {
            entries.forEach((e) => {
                if (e.isIntersecting && !e.target.dataset.decoded) {
                    e.target.dataset.decoded = "1";
                    scrambleOnce(e.target);
                    io.unobserve(e.target);
                }
            });
        },
        { threshold: 0.6 }
    );
    targets.forEach((el) => io.observe(el));
}

/* -------------------------------------------------------------------------
   3) MAGNETIC TARGETS — small interactive elements ease toward the cursor
   ------------------------------------------------------------------------- */
export function initMagnetic() {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    const targets = document.querySelectorAll("[data-magnetic]");

    targets.forEach((el) => {
        let raf = 0;
        const strength = parseFloat(el.dataset.magnetic) || 0.35;

        function onMove(e) {
            const r = el.getBoundingClientRect();
            const relX = e.clientX - (r.left + r.width / 2);
            const relY = e.clientY - (r.top + r.height / 2);
            cancelAnimationFrame(raf);
            raf = requestAnimationFrame(() => {
                el.style.transform = `translate(${relX * strength}px, ${relY * strength}px)`;
            });
        }
        function reset() {
            cancelAnimationFrame(raf);
            el.style.transform = "translate(0,0)";
        }
        el.addEventListener("mousemove", onMove);
        el.addEventListener("mouseleave", reset);
    });
}
