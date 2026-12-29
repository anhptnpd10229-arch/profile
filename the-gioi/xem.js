/*
  Trang xem thế giới đảo bay. File the-gioi.glb xuất từ Blender bằng xuat_web.py.
  Màu của mọi vật nằm ở đỉnh lưới; vật liệu trong file chỉ là tên, được thay bằng vật liệu bên dưới.
*/
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";

const $ = (id) => document.getElementById(id);
const canvas = $("view");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const touch = matchMedia("(pointer: coarse)").matches;
const fail = (text) => { $("loadText").textContent = text; };

/* Toạ độ theo Blender (x, y, z), r là cỡ đảo, side là hướng nhìn riêng tính bằng độ (0 = từ phía nam) */
const PLACES = [
  { name: "Toàn cảnh" },
  { name: "Đảo trung tâm", at: [0, 0, 6], r: 44 },
  { name: "Thành phố tương lai", at: [-90, 200, 60], r: 62 },
  { name: "Cổng không gian", at: [92, 216, 41], r: 40, side: 12 },
  { name: "Công viên tiền sử", at: [-120, 56, -14], r: 46 },
  { name: "Khu nghỉ dưỡng", at: [-101, -138, -18], r: 46, side: -35 },
  { name: "Nông trại", at: [175, 13, 6], r: 46 },
  { name: "Cảng bay", at: [111, 100, 14], r: 50 },
  { name: "Vườn thiền", at: [-59, 116, -4], r: 21 },
  { name: "Đảo mùa thu", at: [30, 107, -14], r: 21 },
  { name: "Đảo nấm", at: [100, 41, -2], r: 20 },
  { name: "Đảo cướp biển", at: [76, -121, -10], r: 21 },
  { name: "Đảo thú cưng", at: [-74, -14, -21], r: 18 }
];
const fromBlender = ([x, y, z]) => new THREE.Vector3(x, z, -y);

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
} catch {
  fail("Trình duyệt này chưa hỗ trợ xem 3D. Bạn thử mở bằng Chrome, Edge hoặc Safari bản mới nhé.");
  throw new Error("Không có WebGL");
}
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
let ratio = Math.min(devicePixelRatio, touch ? 1.5 : 2);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 1, 4000);
const HAZE = new THREE.Color("#a5cbf2");
scene.fog = new THREE.Fog(HAZE, 480, 2000);

/* ---------- trời, nắng ---------- */
const SUN = new THREE.Vector3(-0.42, 0.55, 0.78).normalize();
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(2500, 32, 20),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: SUN } },
    vertexShader: "varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec3 d; uniform vec3 sun;
      void main(){
        vec3 n = normalize(d);
        vec3 c = n.y > 0. ? mix(vec3(.42,.66,.95), vec3(.07,.24,.66), smoothstep(0., .7, n.y)) : mix(vec3(.42,.66,.95), vec3(.20,.42,.80), smoothstep(0., .8, -n.y));
        c = mix(c, vec3(.92, .93, .96), pow(1. - smoothstep(0., .25, abs(n.y)), 2.) * .3);
        float s = max(dot(n, sun), 0.);
        c += vec3(1., .72, .42) * (pow(s, 6.) * .18 + pow(s, 350.) * 2.);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
);
scene.add(sky);
{
  const pmrem = new THREE.PMREMGenerator(renderer);
  const only = new THREE.Scene();
  only.add(sky.clone());
  scene.environment = pmrem.fromScene(only, 0, 1, 4000).texture;
  pmrem.dispose();
}
scene.add(new THREE.HemisphereLight("#dcebff", "#8a7a6a", 0.9));
const sun = new THREE.DirectionalLight("#ffe2b8", 3.4);
sun.position.copy(SUN).multiplyScalar(600);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(touch ? 2048 : 4096);
Object.assign(sun.shadow.camera, { left: -270, right: 270, top: 270, bottom: -270, near: 100, far: 1100 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.25;
scene.add(sun);

/* ---------- vật liệu ---------- */
const time = { value: 0 };
const focus = { value: 400 }; // khoảng cách tới điểm đang ngắm: mây chắn trước mặt sẽ tan dần
const shared = { time, focus, sun: { value: SUN }, haze: { value: HAZE } };
const VERTEX = `
  varying vec2 vUv; varying vec3 vLocal, vWorld, vNormalW;
  void main(){
    vUv = uv; vLocal = position;
    vec4 w = modelMatrix * vec4(position, 1.);
    vWorld = w.xyz; vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const HEAD = `
  uniform float time, focus; uniform vec3 sun, haze;
  varying vec2 vUv; varying vec3 vLocal, vWorld, vNormalW;
  float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float noise(vec2 p){
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
  }
  float fbm(vec2 p){ return noise(p) * .55 + noise(p * 2.1 + 7.) * .3 + noise(p * 4.3 + 3.) * .15; }
  vec4 finish(vec3 c, float a){
    float far = smoothstep(480., 2000., distance(vWorld, cameraPosition));
    return vec4(mix(c, haze, far), a);
  }`;
const TAIL = "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}";
const shader = (body, options = {}) =>
  new THREE.ShaderMaterial({ uniforms: shared, vertexShader: VERTEX, fragmentShader: `${HEAD}\nvoid main(){${body}${TAIL}`, transparent: true, ...options });

const solid = (options) => new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide, envMapIntensity: 0.55, ...options });
const MATERIALS = {
  W_Nham: solid({ roughness: 0.85 }),
  W_Bong: solid({ roughness: 0.4 }),
  W_KimLoai: solid({ roughness: 0.38, metalness: 0.6, envMapIntensity: 1 }),
  W_Sang: new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.15, 1.15, 1.15), side: THREE.DoubleSide }),
  W_Kinh: solid({ roughness: 0.12, transparent: true, depthWrite: false, envMapIntensity: 1.2 }),
  W_KinhSang: new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.15, 1.15, 1.15), transparent: true, depthWrite: false, side: THREE.DoubleSide }),
  MistSoft: new THREE.MeshBasicMaterial({ color: "#eef4ff", transparent: true, opacity: 0.16, depthWrite: false }),
  CloudSoft: shader(`
    vec3 n = normalize(vNormalW), v = normalize(cameraPosition - vWorld);
    float up = clamp((n.y + .9) / 1.8, 0., 1.);
    vec3 c = up < .5 ? mix(vec3(.50,.58,.76), vec3(.84,.88,.96), up * 2.) : mix(vec3(.84,.88,.96), vec3(1.,.98,.95), up * 2. - 1.);
    c *= .72 + .42 * max(dot(n, sun), 0.) * vec3(1., .93, .82);
    float d = distance(vWorld, cameraPosition);
    float a = .94 * (1. - smoothstep(.45, .98, 1. - abs(dot(n, v))));
    a *= smoothstep(.45, .95, d / focus);
    if (a < .01) discard;
    gl_FragColor = finish(c, a);`),
  FallWater: shader(`
    float n = fbm(vec2(vUv.x * 24., vUv.y * 9. + time * 1.6));
    float edge = pow(max(1. - abs(vUv.x - .5) * 2., 0.), .45);
    float a = edge * min(vUv.y * 14., 1.) * (n * .45 + .55);
    gl_FragColor = finish(mix(vec3(.45,.75,.95), vec3(1.), smoothstep(.3, .75, n)), a);`, { side: THREE.DoubleSide, depthWrite: false }),
  N_ResortSea: shader(`
    vec2 p = vec2(vWorld.x, -vWorld.z);
    float d = dot(p - vec2(-100., -140.), vec2(-.581, -.814));
    float n = fbm(p * .22 + time * .12), w = fbm(p * .9 - time * .25);
    vec3 c = mix(vec3(.0,.16,.42), vec3(.04,.52,.82), smoothstep(.3, .7, n));
    c = mix(c, vec3(.18,.72,.80), smoothstep(10., -6., d) * .7) + smoothstep(.66, .8, w) * .22;
    float a = clamp((d - 8.) / 14. * .45 + .62, .55, .95) * (1. - pow(clamp((d - 18.) / 22., 0., 1.), 1.4));
    gl_FragColor = finish(c, a);`, { side: THREE.DoubleSide, depthWrite: false }),
  N_PortalSwirl: shader(`
    float r = length(vLocal.xy), t = fract(atan(vLocal.x, vLocal.y) * .477 + r * .16 - time * .18);
    vec3 a = vec3(.10,.02,.45), b = vec3(.60,.20,1.), c = vec3(.90,.95,1.), e = vec3(.15,.85,1.);
    vec3 k = t < .5 ? mix(a, b, t * 2.) : t < .78 ? mix(b, c, (t - .5) / .28) : mix(c, e, (t - .78) / .22);
    k = mix(k, a, smoothstep(.94, 1., t));
    gl_FragColor = finish(k * (fbm(vLocal.xy * .5 + time * .2) * .8 + .7) * 1.3, 1.);`, { side: THREE.DoubleSide, transparent: false })
};

/* ---------- điều khiển ---------- */
const controls = new OrbitControls(camera, canvas);
Object.assign(controls, {
  enableDamping: true, dampingFactor: 0.06, rotateSpeed: touch ? 0.7 : 0.55, zoomSpeed: 0.9,
  minDistance: 7, maxDistance: 860, maxPolarAngle: Math.PI * 0.72, autoRotateSpeed: 0.35
});
controls.listenToKeyEvents(window);

let spinning = !calm, flight = null, current = -1;
$("spin").onclick = () => { spinning = !spinning; paint(); };
function paint() {
  $("spin").setAttribute("aria-pressed", spinning);
  [...$("places").children].forEach((b, i) => b.setAttribute("aria-current", i === current));
}

// màn hình dọc hẹp hơn nên phải lùi xa hơn mới thấy trọn
const fit = () => Math.max(1, 1.25 / camera.aspect);
function goal(place) {
  if (!place.at) {
    const target = new THREE.Vector3(12, 4, -25);
    return { target, position: target.clone().add(new THREE.Vector3(262, 150, 262).multiplyScalar(Math.min(2.1, fit()))) };
  }
  const target = fromBlender(place.at);
  const away = camera.position.clone().sub(controls.target);
  const turn = place.side === undefined ? Math.atan2(away.x, away.z) : THREE.MathUtils.degToRad(place.side);
  const distance = place.r * 2.3 * fit(), tilt = 0.42;
  return {
    target,
    position: target.clone().add(new THREE.Vector3(Math.sin(turn) * Math.cos(tilt), Math.sin(tilt), Math.cos(turn) * Math.cos(tilt)).multiplyScalar(distance))
  };
}
function fly(index) {
  current = index;
  const end = goal(PLACES[index]);
  if (calm) { camera.position.copy(end.position); controls.target.copy(end.target); }
  else flight = { ...end, from: camera.position.clone(), look: controls.target.clone(), t: 0 };
  paint();
}
PLACES.forEach((place, i) => {
  const b = Object.assign(document.createElement("button"), { type: "button", className: "kinh nut", textContent: place.name });
  b.onclick = () => { fly(i); b.scrollIntoView({ behavior: calm ? "auto" : "smooth", inline: "center", block: "nearest" }); };
  $("places").append(b);
});
$("places").addEventListener("wheel", (e) => { $("places").scrollLeft += e.deltaY; }, { passive: true });
$("hint").textContent = touch ? "Một ngón để xoay · hai ngón để phóng to, di chuyển" : "Kéo để xoay · lăn chuột để phóng to · chuột phải để di chuyển";
controls.addEventListener("start", () => { flight = null; current = -1; paint(); $("hint").classList.add("gone"); });

function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(ratio);
  renderer.setSize(innerWidth, innerHeight, false);
}
addEventListener("resize", resize);
resize();
{
  const start = goal(PLACES[0]);
  controls.target.copy(start.target);
  camera.position.copy(start.position);
  current = 0;
  paint();
}

/* ---------- tải cảnh ---------- */
const draco = new DRACOLoader().setDecoderPath("../vendor/addons/libs/draco/");
const loader = new GLTFLoader().setDRACOLoader(draco);
const small = []; // vật nhỏ chuyển động: ở quá xa thì khỏi vẽ
let mixer;
loader.load("the-gioi.glb", (gltf) => {
  const moving = new Set(gltf.animations.flatMap((clip) => clip.tracks.map((t) => t.name.split(".")[0])));
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    let live = false;
    for (let p = o; p; p = p.parent) live ||= moving.has(p.name);
    if (!moving.has(o.name)) o.matrixAutoUpdate = false;
    if (!o.isMesh) return;
    const name = o.material.name;
    if (MATERIALS[name]) o.material = MATERIALS[name];
    const lit = o.material.isMeshStandardMaterial;
    o.receiveShadow = lit;
    o.castShadow = lit && !live && !o.material.transparent;
    if (live) {
      o.geometry.computeBoundingSphere();
      small.push(o);
    }
  });
  scene.add(gltf.scene);
  mixer = new THREE.AnimationMixer(gltf.scene);
  for (const clip of gltf.animations) mixer.clipAction(clip).play();
  mixer.setTime(12);
  renderer.compile(scene, camera);
  renderer.render(scene, camera);
  renderer.shadowMap.autoUpdate = false; // bóng của vật đứng yên chỉ cần tính một lần
  draco.dispose();
  $("load").classList.add("gone");
  setTimeout(() => $("hint").classList.add("gone"), 9000);
  document.documentElement.dataset.ready = "1";
}, (e) => {
  const total = e.total || 10400000, share = Math.min(1, e.loaded / total);
  $("fill").style.width = `${share * 100}%`;
  $("loadText").textContent = share < 1 ? `Đang tải ${Math.round(share * 100)}%` : "Đang dựng cảnh…";
}, (error) => {
  console.error(error);
  fail(location.protocol === "file:" ? "Trang này cần mở qua địa chỉ web, không mở trực tiếp từ file." : "Không tải được cảnh 3D. Bạn kiểm tra mạng rồi tải lại trang nhé.");
});

/* ---------- vòng lặp ---------- */
const clock = new THREE.Clock(), spot = new THREE.Vector3();
let count = 0, slow = 0, span = 0;
renderer.setAnimationLoop(() => {
  const raw = clock.getDelta(), dt = Math.min(raw, 0.1);
  if (!calm) { time.value += dt; mixer?.update(dt); }

  if (flight) {
    flight.t = Math.min(1, flight.t + dt / 2.4);
    const k = flight.t < 0.5 ? 4 * flight.t ** 3 : 1 - (-2 * flight.t + 2) ** 3 / 2;
    camera.position.lerpVectors(flight.from, flight.position, k);
    camera.position.y += Math.sin(Math.PI * k) * flight.from.distanceTo(flight.position) * 0.12;
    controls.target.lerpVectors(flight.look, flight.target, k);
    if (flight.t === 1) flight = null;
  }
  controls.autoRotate = spinning && !flight;
  controls.update(dt);
  controls.target.clamp({ x: -260, y: -90, z: -300 }, { x: 260, y: 130, z: 240 });
  focus.value = camera.position.distanceTo(controls.target);
  sky.position.copy(camera.position);

  if (count++ % 12 === 0) {
    for (const o of small) {
      spot.setFromMatrixPosition(o.matrixWorld);
      o.visible = o.geometry.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() / spot.distanceTo(camera.position) > 0.0016;
    }
  }
  // máy yếu thì tự giảm độ nét để không giật
  if (mixer && !document.hidden && raw < 0.5) {
    span += raw; slow++;
    if (span > 2.5) {
      if (slow / span < 34 && ratio > 0.8) { ratio = Math.max(0.8, ratio * 0.8); resize(); }
      span = slow = 0;
    }
  }
  renderer.render(scene, camera);
});

if (location.search.includes("do")) window.xem = { renderer, scene, camera, controls, fly, PLACES };
