/* ==========================================================================
   NEON ABYSS — webgl/abyssHero.js
   The living hero: a full-screen raymarched "abyss portal" rendered in a
   GLSL fragment shader. Domain-warped fbm nebula spiralling into an infinite
   tunnel, a breathing cyan core, mouse parallax, scroll-reactive descent,
   click ripples, and built-in film grain. Reveals from the center outward.
   Pure generative art — no image required. Falls back gracefully.
   ========================================================================== */

import * as THREE from "three";

const FRAG = /* glsl */ `
precision highp float;

uniform float uTime;
uniform vec2  uRes;
uniform vec2  uMouse;     // -0.5..0.5
uniform float uScroll;    // 0..1 descent
uniform float uReveal;    // 0..1.9 iris reveal
uniform float uPulse;     // click ripple energy 0..1

// --- hash / value noise / fbm -------------------------------------------
float hash(vec2 p){
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  float a = hash(i), b = hash(i + vec2(1.,0.));
  float c = hash(i + vec2(0.,1.)), d = hash(i + vec2(1.,1.));
  vec2 u = f*f*(3.-2.*f);
  return mix(mix(a,b,u.x), mix(c,d,u.x), u.y);
}
float fbm(vec2 p){
  float v = 0.0, amp = 0.5;
  for(int i=0;i<6;i++){ v += amp*noise(p); p *= 2.03; amp *= 0.5; }
  return v;
}

void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5*uRes) / uRes.y;
  uv += uMouse * 0.07;                 // subtle parallax

  float r = length(uv);
  float a = atan(uv.y, uv.x);

  // infinite tunnel coordinate (accelerates with scroll + click pulse)
  float speed = 0.12 + uScroll*0.55 + uPulse*0.6;
  float z = 0.30/(r + 0.05) + uTime*speed;
  vec2 tuv = vec2(a/6.2831853*3.0, z);

  // domain-warped nebula
  float w = fbm(tuv*1.4 + uTime*0.04);
  float n = fbm(tuv*3.0 + vec2(w, w*0.5));
  n = pow(n, 1.7);

  float depth = smoothstep(0.0, 0.85, r);

  // cloud color: deep charcoal -> icy cyan, shifting cooler as you descend
  vec3 cool = mix(vec3(0.16,0.55,0.72), vec3(0.10,0.42,0.85), uScroll);
  vec3 cloud = mix(vec3(0.015,0.03,0.05), cool, n);
  vec3 col = cloud * depth;

  // breathing core glow — the light in the dark
  float breathe = 0.85 + 0.15*sin(uTime*0.9);
  float core = exp(-r*6.5) * breathe;
  col += vec3(0.45,0.92,1.0) * core * (1.25 + uPulse*2.0);

  // thin pulsing ring
  float ring = smoothstep(0.018, 0.0, abs(r - (0.15 + uPulse*0.25)));
  col += vec3(0.55,0.95,1.0) * ring * (0.35 + 0.35*sin(uTime*2.0));

  // faint radial god-ray streaks
  float rays = 0.5 + 0.5*sin(a*18.0 + uTime*0.6);
  col += cool * rays * exp(-r*3.2) * 0.06;

  // vignette
  col *= smoothstep(1.25, 0.15, r);

  // film grain
  float g = hash(gl_FragCoord.xy + fract(uTime));
  col += (g - 0.5) * 0.055;

  // iris reveal from the center outward
  float rev = 1.0 - smoothstep(uReveal - 0.35, uReveal, r);
  col *= rev;

  gl_FragColor = vec4(col, 1.0);
}
`;

const VERT = /* glsl */ `
void main(){ gl_Position = vec4(position, 1.0); }
`;

export function initAbyssHero(canvas) {
    if (!canvas) return null;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer;
    try {
        renderer = new THREE.WebGLRenderer({
            canvas,
            antialias: false,
            alpha: false,
            powerPreference: "high-performance",
        });
    } catch (e) {
        return null;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));

    const scene = new THREE.Scene();
    const camera = new THREE.Camera();

    const uniforms = {
        uTime: { value: 0 },
        uRes: { value: new THREE.Vector2(1, 1) },
        uMouse: { value: new THREE.Vector2(0, 0) },
        uScroll: { value: 0 },
        uReveal: { value: 0.05 },
        uPulse: { value: 0 },
    };

    const mat = new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms,
        depthTest: false,
        depthWrite: false,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    scene.add(quad);

    // pointer + click
    let mx = 0, my = 0;
    addEventListener(
        "mousemove",
        (e) => {
            mx = e.clientX / innerWidth - 0.5;
            my = 0.5 - e.clientY / innerHeight;
        },
        { passive: true }
    );
    addEventListener(
        "pointerdown",
        () => {
            uniforms.uPulse.value = 1.0; // decays in the loop
        },
        { passive: true }
    );

    function resize() {
        const w = canvas.clientWidth || innerWidth;
        const h = canvas.clientHeight || innerHeight;
        renderer.setSize(w, h, false);
        uniforms.uRes.value.set(
            w * renderer.getPixelRatio(),
            h * renderer.getPixelRatio()
        );
    }

    let running = false, raf = 0, t = 0;
    const clock = new THREE.Clock();

    function frame() {
        const dt = Math.min(clock.getDelta(), 0.05);
        t += reduce ? dt * 0.25 : dt;
        uniforms.uTime.value = t;

        // ease mouse
        uniforms.uMouse.value.x += (mx - uniforms.uMouse.value.x) * 0.04;
        uniforms.uMouse.value.y += (my - uniforms.uMouse.value.y) * 0.04;

        // decay click pulse
        uniforms.uPulse.value *= 0.94;

        renderer.render(scene, camera);
        if (running) raf = requestAnimationFrame(frame);
    }

    function start() {
        if (running) return;
        running = true;
        clock.getDelta();
        raf = requestAnimationFrame(frame);
    }
    function stop() {
        running = false;
        cancelAnimationFrame(raf);
    }

    resize();
    addEventListener("resize", resize, { passive: true });

    // pause when hero scrolls away
    const io = new IntersectionObserver(
        (entries) => entries.forEach((e) => (e.isIntersecting ? start() : stop())),
        { threshold: 0.02 }
    );
    io.observe(canvas);

    return {
        start,
        stop,
        resize,
        // GSAP drives the iris reveal after preloader
        reveal(onDone) {
            const target = { v: 0.05 };
            const step = () => {
                target.v += (1.9 - target.v) * 0.03;
                uniforms.uReveal.value = target.v;
                if (target.v < 1.85) requestAnimationFrame(step);
                else onDone && onDone();
            };
            if (reduce) {
                uniforms.uReveal.value = 1.9;
                onDone && onDone();
            } else step();
        },
        setScroll(p) {
            uniforms.uScroll.value = p;
        },
    };
}
