/* ==========================================================================
   NEON ABYSS — assets.js
   Curated media map. Free, hotlink-friendly sources:
   · images.unsplash.com  (dark architecture + B&W editorial portraits)
   · cdn.coverr.co / mixkit  (cinematic loops)
   Every image ships with a CSS gradient fallback so a failed request
   never breaks the cinema.
   ========================================================================== */

// Unsplash direct image params: dark, high-contrast, cinematic crops.
const U = (id, w = 1920, extra = "") =>
    `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80&${extra}`;

export const IMAGES = {
    // Hero — monumental dark architecture / deep corridor
    hero: U("1470071459604-3b5ec3a7fe05", 2400, "sat=-40"),
    // Descent — vast structure, dramatic perspective
    descent: U("1518495973542-4542c06a5843", 2400),
    // Human — B&W editorial portrait / profile
    human: U("1531123897727-8f129e1688ce", 1600, "sat=-100"),
    // Editorial figures
    edit1: U("1504384308090-c894fdcc538d", 1400, "sat=-100"),
    edit2: U("1451187580459-43490279c0fa", 1800),
    // Motion gallery stills (treated as looping-feel exhibition pieces)
    g1: U("1462331940025-496dfbfc7564", 1200),
    g2: U("1419242902214-272b3f66ee7a", 1200),
    g3: U("1534796636912-3b95b3ab5986", 1200),
    g5: U("1447433589675-4aaa569f3e05", 1200),
    // Abyss — something emerging from the dark
    abyss: U("1543722530-d2c3201371e7", 2000),

    // Archive preview images (keyed to rows)
    arch_human: U("1509909756405-be0199881695", 1400, "sat=-100"),
    arch_machine: U("1518709268805-4e9042af9f23", 1400),
    arch_signal: U("1451187580459-43490279c0fa", 1400),
    arch_void: U("1534796636912-3b95b3ab5986", 1400),
    arch_unknown: U("1470071459604-3b5ec3a7fe05", 1400),
};

// Cinematic, muted, looping video. object-fit: cover in CSS.
export const VIDEOS = {
    // Section 06 — slow drift through dark futuristic space
    film: [
        "https://cdn.coverr.co/videos/coverr-a-dark-tunnel-with-lights-1584/1080p.mp4",
        "https://assets.mixkit.co/videos/preview/mixkit-set-of-neon-lights-in-a-dark-tunnel-42537-large.mp4",
    ],
    // Gallery MEMORY_04 — abstract motion loop
    g4: [
        "https://cdn.coverr.co/videos/coverr-abstract-liquid-2681/1080p.mp4",
        "https://assets.mixkit.co/videos/preview/mixkit-white-liquid-ink-in-water-32651-large.mp4",
    ],
};

// Fallback gradients if an image fails to load (keyed by data-img value).
export const FALLBACK = {
    hero: "radial-gradient(120% 90% at 50% 60%, #101418, #050505 70%)",
    descent: "linear-gradient(180deg, #0a0d10, #050505)",
    human: "linear-gradient(120deg, #0d0d0d, #1a1a1a)",
    edit1: "linear-gradient(135deg, #0c0c0c, #171717)",
    edit2: "linear-gradient(135deg, #0a0e11, #05070a)",
    g1: "linear-gradient(160deg, #0b0f12, #060606)",
    g2: "linear-gradient(160deg, #101010, #060606)",
    g3: "linear-gradient(160deg, #0a0d10, #060606)",
    g5: "linear-gradient(160deg, #0d0b10, #060606)",
    abyss: "radial-gradient(circle, #0e1418, #020202 72%)",
    default: "linear-gradient(135deg, #0a0a0a, #141414)",
};
