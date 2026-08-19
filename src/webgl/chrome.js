/* ==========================================================================
   NEON ABYSS — webgl/chrome.js
   The Machine: a floating chrome sculpture (Three.js). Reflective, mouse-
   reactive, slowly rotating, subtly distorted, scroll-scalable. Reflections
   come from a procedural gradient environment (no external HDR needed).
   Bloom via UnrealBloomPass. Pauses when the section is offscreen.
   ========================================================================== */

import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

export function initChrome(canvas) {
    if (!canvas) return null;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.8));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    camera.position.set(0, 0, 7);

    /* --- procedural environment map for chrome reflections ---------------- */
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = makeEnvScene();
    const envRT = pmrem.fromScene(envScene, 0.04);
    scene.environment = envRT.texture;

    /* --- the sculpture ---------------------------------------------------- */
    // A torus-knot reads as an "unknown piece of technology" — organic yet manufactured.
    const geo = new THREE.TorusKnotGeometry(1.25, 0.42, 240, 40, 2, 3);
    const mat = new THREE.MeshStandardMaterial({
        color: 0xdfe6ea,
        metalness: 1.0,
        roughness: 0.12,
        envMapIntensity: 1.35,
    });
    const knot = new THREE.Mesh(geo, mat);
    scene.add(knot);

    // store base positions for subtle vertex distortion
    const basePos = geo.attributes.position.array.slice();
    const posAttr = geo.attributes.position;

    // faint accent rim light + cool fill
    const rim = new THREE.PointLight(0x78eaff, 22, 40);
    rim.position.set(4, 2, 3);
    scene.add(rim);
    const fill = new THREE.PointLight(0x2a3340, 12, 40);
    fill.position.set(-5, -2, -2);
    scene.add(fill);
    scene.add(new THREE.AmbientLight(0x0a0a0a, 1));

    /* --- post-processing: bloom ------------------------------------------- */
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(
        new THREE.Vector2(1, 1),
        0.55, // strength
        0.9, // radius
        0.85 // threshold
    );
    composer.addPass(bloom);

    /* --- interaction & scroll state --------------------------------------- */
    let tx = 0;
    let ty = 0; // target rotation offsets from mouse
    let cx = 0;
    let cy = 0; // current (eased)
    let scrollScale = 1; // driven externally via setScroll()
    let t = 0;

    addEventListener(
        "mousemove",
        (e) => {
            tx = (e.clientY / window.innerHeight - 0.5) * 0.6;
            ty = (e.clientX / window.innerWidth - 0.5) * 0.9;
        },
        { passive: true }
    );

    function resize() {
        const rect = canvas.getBoundingClientRect();
        const w = rect.width || window.innerWidth;
        const h = rect.height || window.innerHeight;
        renderer.setSize(w, h, false);
        composer.setSize(w, h);
        bloom.setSize(w, h);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
    }

    function distort() {
        if (reduce) return;
        const amp = 0.05;
        for (let i = 0; i < posAttr.count; i++) {
            const ix = i * 3;
            const ox = basePos[ix];
            const oy = basePos[ix + 1];
            const oz = basePos[ix + 2];
            const d =
                Math.sin(ox * 2.5 + t * 1.4) *
                Math.cos(oy * 2.0 + t * 1.1) *
                amp;
            const len = Math.hypot(ox, oy, oz) || 1;
            posAttr.array[ix] = ox + (ox / len) * d;
            posAttr.array[ix + 1] = oy + (oy / len) * d;
            posAttr.array[ix + 2] = oz + (oz / len) * d;
        }
        posAttr.needsUpdate = true;
    }

    let running = false;
    let raf = 0;

    function frame() {
        t += reduce ? 0.002 : 0.01;

        // eased mouse-reactive rotation
        cx += (tx - cx) * 0.05;
        cy += (ty - cy) * 0.05;

        knot.rotation.x = t * 0.25 + cx;
        knot.rotation.y = t * 0.35 + cy;

        // gentle breathing + external scroll scaling
        const breathe = 1 + Math.sin(t * 0.8) * 0.02;
        knot.scale.setScalar(breathe * scrollScale);

        distort();

        // drift the rim light for moving highlights
        rim.position.x = Math.sin(t * 0.5) * 5;
        rim.position.y = Math.cos(t * 0.4) * 3;

        composer.render();
        if (running) raf = requestAnimationFrame(frame);
    }

    function start() {
        if (running) return;
        running = true;
        raf = requestAnimationFrame(frame);
    }
    function stop() {
        running = false;
        cancelAnimationFrame(raf);
    }

    resize();
    addEventListener("resize", resize, { passive: true });

    const io = new IntersectionObserver(
        (entries) => entries.forEach((e) => (e.isIntersecting ? start() : stop())),
        { threshold: 0.02 }
    );
    io.observe(canvas);

    return {
        start,
        stop,
        resize,
        // called by ScrollTrigger: p is 0..1 progress through the section
        setScroll(p) {
            scrollScale = 0.75 + p * 0.6; // grows as you scroll through
            camera.position.z = 7 - p * 1.6; // subtle push-in
        },
    };
}

/* -------------------------------------------------------------------------
   Procedural environment: a dark studio with a couple of bright strips so
   the chrome has something dramatic to reflect. Rendered once into a PMREM.
   ------------------------------------------------------------------------- */
function makeEnvScene() {
    const s = new THREE.Scene();
    s.background = new THREE.Color(0x050505);

    const geo = new THREE.SphereGeometry(15, 32, 32);
    // gradient interior (dark -> slightly cool) via vertex colors
    const mat = new THREE.MeshBasicMaterial({ side: THREE.BackSide });
    mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
            "#include <dithering_fragment>",
            `#include <dithering_fragment>
       float g = smoothstep(-15.0, 15.0, vWorldPos.y);
       vec3 top = vec3(0.06, 0.08, 0.10);
       vec3 bot = vec3(0.01, 0.01, 0.015);
       gl_FragColor.rgb = mix(bot, top, g);`
        );
        shader.vertexShader = shader.vertexShader
            .replace(
                "#include <common>",
                `#include <common>
         varying vec3 vWorldPos;`
            )
            .replace(
                "#include <begin_vertex>",
                `#include <begin_vertex>
         vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;`
            );
    };
    s.add(new THREE.Mesh(geo, mat));

    // bright reflective strips (the drama in the chrome)
    const strip = new THREE.PlaneGeometry(2.2, 12);
    const stripMat = new THREE.MeshBasicMaterial({ color: 0xbfe9f4 });
    const s1 = new THREE.Mesh(strip, stripMat);
    s1.position.set(-6, 0, -4);
    s1.rotation.y = Math.PI / 5;
    s.add(s1);

    const s2 = new THREE.Mesh(
        strip,
        new THREE.MeshBasicMaterial({ color: 0x1a2026 })
    );
    s2.position.set(7, 1, -2);
    s2.rotation.y = -Math.PI / 4;
    s.add(s2);

    // a small cyan accent glow
    const accent = new THREE.Mesh(
        new THREE.PlaneGeometry(1.2, 3),
        new THREE.MeshBasicMaterial({ color: 0x78eaff })
    );
    accent.position.set(2, -3, 5);
    s.add(accent);

    return s;
}
