// A transparent WebGL layer over the scrubbed film: crema-gold dust drifting
// through the warm light, falling faster when the visitor scrolls, leaning with the cursor.
import * as THREE from "three";
import { makeParticles } from "./particles.js";

const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const LITE = matchMedia("(max-width: 768px), (hover: none)").matches;

export function initAtmosphere({ getVelocity }) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  const canvas = document.getElementById("atmos");
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: "low-power" });
  } catch {
    return null;
  }
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(devicePixelRatio, LITE ? 1.25 : 1.5));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 40);
  camera.position.set(0, 1.5, 6);
  const particles = makeParticles(LITE ? 360 : 1100, css("--accent"), renderer.getPixelRatio(), LITE ? 22 : 26, 0.5);
  scene.add(particles);

  const pointer = { x: 0, y: 0 };
  addEventListener("pointermove", (e) => {
    pointer.x = (e.clientX / innerWidth) * 2 - 1;
    pointer.y = -(e.clientY / innerHeight) * 2 + 1;
  }, { passive: true });
  const resize = () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight, false);
  };
  addEventListener("resize", resize);
  resize();

  const cover = document.querySelector(".stage-cover");
  const clock = new THREE.Clock();
  let fall = 0, boost = 0, last = 0;
  renderer.setAnimationLoop(() => {
    const t = clock.getElapsedTime();
    const dt = Math.min(0.05, t - last);
    last = t;
    if (document.hidden || (cover && cover.getBoundingClientRect().top <= 0)) return;
    const v = Math.min(3, Math.abs(getVelocity()) * 0.04);
    boost += (v - boost) * 0.08;
    fall += dt * (0.12 + boost * 0.9);
    camera.position.x += (pointer.x * 0.5 - camera.position.x) * 0.04;
    camera.position.y += (1.5 + pointer.y * 0.3 - camera.position.y) * 0.04;
    camera.lookAt(0, 1.5, 0);
    const u = particles.material.uniforms;
    u.uTime.value = t;
    u.uFall.value = fall;
    u.uBoost.value = boost;
    renderer.render(scene, camera);
  });
  if (import.meta.env.DEV) window.__atmos = { renderer, particles };
  return { renderer, scene, camera };
}
