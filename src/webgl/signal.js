/* ==========================================================================
   NEON ABYSS — webgl/signal.js
   Procedural "unknown transmission": concentric unstable rings + radial
   waveform on a Canvas 2D context. Pauses when offscreen. No dependencies.
   ========================================================================== */

export function initSignal(canvas) {
    if (!canvas) return null;
    const ctx = canvas.getContext("2d");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let w = 0;
    let h = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let running = false;
    let raf = 0;
    let t = 0;

    // pointer influence (subtle)
    let px = 0.5;
    let py = 0.5;
    addEventListener(
        "mousemove",
        (e) => {
            px = e.clientX / window.innerWidth;
            py = e.clientY / window.innerHeight;
        },
        { passive: true }
    );

    function resize() {
        const rect = canvas.getBoundingClientRect();
        w = rect.width;
        h = rect.height;
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = w * dpr;
        canvas.height = h * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    const ACCENT = "120, 234, 255";

    function draw() {
        t += reduce ? 0.002 : 0.008;
        ctx.clearRect(0, 0, w, h);

        const cx = w * 0.5 + (px - 0.5) * 40;
        const cy = h * 0.5 + (py - 0.5) * 40;
        const base = Math.min(w, h) * 0.16;

        // ---- radial waveform ring ----
        const points = 220;
        const rings = 3;
        for (let r = 0; r < rings; r++) {
            ctx.beginPath();
            const radius = base * (1 + r * 0.55);
            const amp = base * (0.12 + r * 0.05);
            for (let i = 0; i <= points; i++) {
                const a = (i / points) * Math.PI * 2;
                // layered noise -> "unstable" signal
                const n =
                    Math.sin(a * 6 + t * 2 + r) * 0.5 +
                    Math.sin(a * 13 - t * 3 + r * 2) * 0.3 +
                    Math.sin(a * 3 + t) * 0.2;
                const rad = radius + n * amp;
                const x = cx + Math.cos(a) * rad;
                const y = cy + Math.sin(a) * rad;
                i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
            }
            ctx.closePath();
            const alpha = 0.5 - r * 0.13;
            ctx.strokeStyle = `rgba(${ACCENT}, ${alpha})`;
            ctx.lineWidth = 1;
            ctx.shadowBlur = 18;
            ctx.shadowColor = `rgba(${ACCENT}, 0.5)`;
            ctx.stroke();
        }
        ctx.shadowBlur = 0;

        // ---- scanning horizontal line (transmission) ----
        const scanY = cy + Math.sin(t * 0.8) * base * 2.2;
        const grad = ctx.createLinearGradient(0, scanY, w, scanY);
        grad.addColorStop(0, "rgba(120,234,255,0)");
        grad.addColorStop(0.5, "rgba(120,234,255,0.25)");
        grad.addColorStop(1, "rgba(120,234,255,0)");
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, scanY);
        ctx.lineTo(w, scanY);
        ctx.stroke();

        // ---- tiny orbiting particles ----
        const dots = 5;
        for (let i = 0; i < dots; i++) {
            const a = t * (0.6 + i * 0.12) + i * 1.4;
            const rad = base * (1.9 + Math.sin(t + i) * 0.25);
            const x = cx + Math.cos(a) * rad;
            const y = cy + Math.sin(a) * rad;
            ctx.beginPath();
            ctx.arc(x, y, 1.6, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${ACCENT}, 0.9)`;
            ctx.fill();
        }

        if (running) raf = requestAnimationFrame(draw);
    }

    function start() {
        if (running) return;
        running = true;
        raf = requestAnimationFrame(draw);
    }
    function stop() {
        running = false;
        cancelAnimationFrame(raf);
    }

    resize();
    addEventListener("resize", resize, { passive: true });

    // only animate while the section is visible
    const io = new IntersectionObserver(
        (entries) => {
            entries.forEach((e) => (e.isIntersecting ? start() : stop()));
        },
        { threshold: 0.05 }
    );
    io.observe(canvas);

    return { start, stop, resize };
}
