/*
  Cảnh nền 3D: trời mây, núi xa, thảo nguyên có cỏ lay theo gió, cây, nhà vườn, chim và bướm.
  Mọi thứ được dựng bằng code. Mèo và cô gái là mẫu .glb, khai báo trong config.js.
*/
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { makeCats } from "./cats.js";

const P = window.PROFILE;
const holder = document.getElementById("scene");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const small = Math.min(screen.width, screen.height) < 700;

// ngẫu nhiên có hạt giống, để mỗi lần tải cảnh giống nhau
let seed = 7;
const rand = (a = 0, b = 1) => {
  seed = (seed * 16807) % 2147483647;
  return a + (seed / 2147483647) * (b - a);
};

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.25 : 1.5));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
holder.append(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xbcd9ee, 0.0036);
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1500);
const time = { value: 0 };
const updates = [];

/* ---------- ánh sáng ---------- */
const sunDir = new THREE.Vector3(0.55, 0.62, 0.35).normalize();
scene.add(new THREE.HemisphereLight(0xbfe0ff, 0x4d6b2a, 1.25));
const sun = new THREE.DirectionalLight(0xfff0d2, 3.1);
sun.position.copy(sunDir).multiplyScalar(60);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 10, far: 130 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
scene.add(sun);

/* ---------- bầu trời và mây ---------- */
const noiseGlsl = `
  float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
  float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<6;i++){ v+=a*noise(p); p=p*2.03+vec2(17.3,9.1); a*=0.5; } return v; }
`;
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(900, 32, 24),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { time, sunDir: { value: new THREE.Vector3(0.42, 0.33, -1).normalize() } },
    vertexShader: `varying vec3 dir; void main(){ dir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform float time; uniform vec3 sunDir; varying vec3 dir; ${noiseGlsl}
      void main(){
        vec3 d = normalize(dir);
        float h = max(d.y, 0.0);
        vec3 col = mix(vec3(0.50,0.69,0.85), vec3(0.11,0.35,0.73), smoothstep(0.0, 0.22, h));
        col = mix(col, vec3(0.025,0.16,0.50), smoothstep(0.18, 0.75, h));
        float s = max(dot(d, sunDir), 0.0);
        col += vec3(1.0,0.82,0.52) * pow(s, 14.0) * 0.28;
        if (d.y > 0.0) {
          vec2 uv = d.xz / (d.y + 0.13) * 1.25 + vec2(time * 0.008, time * 0.002);
          float n = fbm(uv + fbm(uv * 1.7) * 0.55);
          float cover = smoothstep(0.52, 0.80, n) * smoothstep(0.015, 0.13, d.y);
          float lit = fbm(uv + sunDir.xz * 0.22 + 0.3);
          vec3 cloud = mix(vec3(1.0,0.98,0.95), vec3(0.56,0.66,0.80), smoothstep(0.45, 0.80, lit));
          col = mix(col, cloud, cover * 0.96);
        }
        col += vec3(1.0,0.93,0.75) * (pow(s, 1400.0) * 6.0 + pow(s, 160.0) * 0.55);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
);
scene.add(sky);

/* ---------- địa hình và con đường đất ---------- */
const smooth = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);
function heightAt(x, z) {
  const hills = Math.sin(x * 0.055 + 1.3) * Math.cos(z * 0.047) * 2.6 + Math.sin(x * 0.021 - z * 0.03) * 3.4;
  const bumps = Math.sin(x * 0.63) * Math.sin(z * 0.57) * 0.09;
  const away = smooth(14, 55, Math.hypot(x, z + 4));
  return hills * away + bumps;
}
// đường mòn uốn từ tiền cảnh về phía ngôi nhà
const pathX = (z) => -1.2 - smooth(4, -16, z) * 6.2 + Math.sin(z * 0.32) * 0.9;
const onPath = (x, z) => (z > -17 ? 1 - smooth(0.45, 1.25, Math.abs(x - pathX(z))) : 0);

function canvasTexture(size, paint, repeat = 1) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  paint(c.getContext("2d"), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.setScalar(repeat);
  t.anisotropy = 8;
  return t;
}
const speckle = (base, tones, count, len) => (g, s) => {
  g.fillStyle = base;
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < count; i++) {
    g.fillStyle = tones[Math.floor(rand(0, tones.length))];
    g.fillRect(rand(0, s), rand(0, s), rand(1, 3), rand(1, len));
  }
};

const ground = new THREE.PlaneGeometry(600, 600, 240, 240).rotateX(-Math.PI / 2);
{
  const pos = ground.attributes.position;
  const colors = [];
  const green = new THREE.Color(), dry = new THREE.Color(0x8fa93a), lush = new THREE.Color(0x3f6f1f), dirt = new THREE.Color(0xa68a5c);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, heightAt(x, z));
    const patch = (Math.sin(x * 0.13) * Math.sin(z * 0.11) + Math.sin(x * 0.041 + z * 0.067)) * 0.25 + 0.5;
    green.copy(lush).lerp(dry, patch).lerp(dirt, onPath(x, z));
    colors.push(green.r, green.g, green.b);
  }
  ground.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  ground.computeVertexNormals();
}
const detail = canvasTexture(256, speckle("#d8d8d8", ["#fff", "#b4b4b4", "#eee", "#9c9c9c"], 5000, 6), 240);
const earth = new THREE.Mesh(ground, new THREE.MeshStandardMaterial({ vertexColors: true, map: detail, roughness: 1 }));
earth.receiveShadow = true;
scene.add(earth);

/* ---------- gió: dùng chung cho cỏ, hoa, lá ---------- */
function windy(material, strength, byHeight = true) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.time = time;
    shader.vertexShader = "uniform float time;\n" + shader.vertexShader.replace(
      "#include <project_vertex>",
      `vec4 wp = vec4(transformed, 1.0);
       #ifdef USE_INSTANCING
         wp = instanceMatrix * wp;
       #endif
       wp = modelMatrix * wp;
       float gust = sin(time * 1.7 + wp.x * 0.35 + wp.z * 0.22) + 0.45 * sin(time * 3.9 + wp.x * 1.3 + wp.z * 0.9);
       float bend = ${byHeight ? "position.y * position.y" : "1.0"} * ${strength.toFixed(3)};
       wp.x += gust * bend;
       wp.z += gust * bend * 0.45;
       vec4 mvPosition = viewMatrix * wp;
       gl_Position = projectionMatrix * mvPosition;`
    );
  };
  return material;
}

/* ---------- khoảng trống: cỏ thấp xuống quanh nhân vật ---------- */
const clearings = { value: [new THREE.Vector4(), new THREE.Vector4()] }; // x, z, bán kính ngang, bán kính sâu
function clearable(material, keep) {
  const wind = material.onBeforeCompile;
  material.onBeforeCompile = (shader) => {
    wind(shader);
    shader.uniforms.clearings = clearings;
    shader.vertexShader = "uniform vec4 clearings[2];\n" + shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
       for (int i = 0; i < 2; i++) {
         vec2 gap = (instanceMatrix[3].xz - clearings[i].xy) / max(clearings[i].zw, vec2(0.001));
         transformed *= mix(${keep.toFixed(2)}, 1.0, smoothstep(0.75, 1.25, length(gap)));
       }`
    );
  };
  return material;
}

/* ---------- thảm cỏ ---------- */
function bladeGeometry() {
  const g = new THREE.PlaneGeometry(1, 1, 1, 4).translate(0, 0.5, 0);
  const pos = g.attributes.position;
  const colors = [], normals = [];
  const base = new THREE.Color(0x2c4f12), tip = new THREE.Color(0xb6d65a), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    pos.setX(i, pos.getX(i) * (1 - y * y * 0.92));
    pos.setZ(i, y * y * 0.28);
    c.copy(base).lerp(tip, Math.pow(y, 1.3));
    colors.push(c.r, c.g, c.b);
    normals.push(0, 1, 0.25); // pháp tuyến hướng lên cho cỏ sáng đều
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  return g;
}
const dummy = new THREE.Object3D();
function scatter(mesh, count, place) {
  for (let i = 0; i < count; i++) {
    place(dummy, i);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  scene.add(mesh);
}
// điểm ngẫu nhiên trong vùng nhìn thấy, gần máy quay thì dày hơn
function spot(reach, power) {
  const z = 8.2 - Math.pow(rand(), power) * reach;
  const half = small ? 4 + (9 - z) * 0.75 : 6 + (9 - z) * 1.05;
  return [rand(-half, half), z];
}
const grassCount = small ? 34000 : 75000;
const grass = new THREE.InstancedMesh(bladeGeometry(), clearable(windy(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 0.16), 0.28), grassCount);
const tint = new THREE.Color();
scatter(grass, grassCount, (o, i) => {
  let x, z;
  do { [x, z] = spot(52, 1.7); } while (rand() < onPath(x, z));
  const tall = rand(0.11, 0.3) * (rand() < 0.04 ? 1.8 : 1);
  o.position.set(x, heightAt(x, z) - 0.02, z);
  o.rotation.set(rand(-0.25, 0.25), rand(0, Math.PI * 2), rand(-0.25, 0.25));
  o.scale.set(rand(0.035, 0.065), tall, tall);
  grass.setColorAt(i, tint.setHSL(rand(0.19, 0.29), rand(0.15, 0.45), rand(0.68, 0.92)));
});

/* ---------- hoa dại ---------- */
const petalTexture = canvasTexture(64, (g) => {
  g.translate(32, 32);
  g.fillStyle = "#fff";
  for (let i = 0; i < 5; i++) { g.rotate((Math.PI * 2) / 5); g.beginPath(); g.ellipse(0, -16, 10, 15, 0, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = "#f5b400";
  g.beginPath(); g.arc(0, 0, 8, 0, Math.PI * 2); g.fill();
});
const flowerCount = small ? 450 : 1100;
const flowers = new THREE.InstancedMesh(
  new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2.4),
  clearable(windy(new THREE.MeshLambertMaterial({ map: petalTexture, alphaTest: 0.5, side: THREE.DoubleSide }), 0.035, false), 0),
  flowerCount
);
const petalColors = [0xffffff, 0xffffff, 0xffe45c, 0xff9ec4, 0xc9a2ff, 0xff7a5c].map((c) => new THREE.Color(c));
let cluster = [0, 0], clusterColor = petalColors[0];
scatter(flowers, flowerCount, (o, i) => {
  if (i % 9 === 0) {
    do { cluster = spot(40, 1.4); } while (onPath(...cluster) > 0);
    clusterColor = petalColors[Math.floor(rand(0, petalColors.length))];
  }
  const x = cluster[0] + rand(-0.6, 0.6), z = cluster[1] + rand(-0.6, 0.6);
  o.position.set(x, heightAt(x, z) + rand(0.22, 0.36), z);
  o.rotation.set(0, rand(0, 6.3), 0);
  o.scale.setScalar(rand(0.1, 0.18));
  flowers.setColorAt(i, clusterColor);
});

/* ---------- cây ---------- */
const leafTexture = canvasTexture(256, (g, s) => {
  for (let i = 0; i < 90; i++) {
    const a = rand(0, Math.PI * 2), r = Math.sqrt(rand()) * s * 0.4;
    g.save();
    g.translate(s / 2 + Math.cos(a) * r, s / 2 + Math.sin(a) * r);
    g.rotate(rand(0, 6.3));
    g.fillStyle = `hsl(${rand(78, 112)} ${rand(45, 70)}% ${rand(22, 46)}%)`;
    g.beginPath();
    g.moveTo(-17, 0);
    g.quadraticCurveTo(0, -11, 17, 0);
    g.quadraticCurveTo(0, 11, -17, 0);
    g.fill();
    g.strokeStyle = "rgba(230,255,180,.35)";
    g.beginPath(); g.moveTo(-15, 0); g.lineTo(15, 0); g.stroke();
    g.restore();
  }
});
const barkTexture = canvasTexture(128, speckle("#6b4a31", ["#4a3220", "#8a6645", "#57391f", "#9b7a58"], 1400, 22), 1);
const bark = new THREE.MeshStandardMaterial({ map: barkTexture, roughness: 1 });
const leafMaterial = windy(new THREE.MeshLambertMaterial({ map: leafTexture, alphaTest: 0.5, side: THREE.DoubleSide, emissive: 0x1d3308 }), 0.05, false);
const up = new THREE.Vector3(0, 1, 0);

function makeTree(leafCount) {
  const tree = new THREE.Group();
  const tips = [];
  const branch = (from, dir, length, radius, depth) => {
    const to = from.clone().addScaledVector(dir, length);
    const limb = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.68, radius, length, 8), bark);
    limb.position.copy(from).lerp(to, 0.5);
    limb.quaternion.setFromUnitVectors(up, dir);
    limb.castShadow = limb.receiveShadow = true;
    tree.add(limb);
    if (depth === 0) return tips.push(to);
    const kids = depth > 2 ? 4 : 3;
    for (let i = 0; i < kids; i++) {
      const a = (i / kids) * Math.PI * 2 + rand(-0.5, 0.5);
      const next = dir.clone().add(new THREE.Vector3(Math.cos(a), rand(0.05, 0.5), Math.sin(a)).multiplyScalar(rand(0.55, 0.95))).normalize();
      branch(to, next, length * rand(0.68, 0.82), radius * 0.6, depth - 1);
    }
    if (depth < 3) tips.push(to);
  };
  branch(new THREE.Vector3(), up.clone(), 2.3, 0.34, 3);
  const leaves = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.85, 0.85), leafMaterial, leafCount);
  for (let i = 0; i < leafCount; i++) {
    const tip = tips[i % tips.length];
    dummy.position.set(tip.x + rand(-0.75, 0.75), tip.y + rand(-0.55, 0.75), tip.z + rand(-0.75, 0.75));
    dummy.rotation.set(rand(-1.2, 1.2), rand(0, 6.3), rand(-1.2, 1.2));
    dummy.scale.setScalar(rand(0.65, 1.2));
    dummy.updateMatrix();
    leaves.setMatrixAt(i, dummy.matrix);
    leaves.setColorAt(i, tint.setHSL(rand(0.2, 0.3), rand(0.2, 0.5), rand(0.62, 0.9)));
  }
  leaves.castShadow = true;
  tree.add(leaves);
  return tree;
}
const bigTree = makeTree(small ? 900 : 1900);
scene.add(bigTree);
const prototype = makeTree(small ? 260 : 520);
for (let i = 0; i < (small ? 18 : 38); i++) {
  const t = prototype.clone();
  const side = i % 2 ? 1 : -1;
  const x = side * rand(14, 75), z = rand(-95, -18);
  t.position.set(x, heightAt(x, z) - 0.1, z);
  t.rotation.y = rand(0, 6.3);
  t.scale.setScalar(rand(0.55, 1.25));
  t.traverse((o) => { o.castShadow = false; });
  scene.add(t);
}

/* ---------- núi xa ---------- */
function mountains(radius, height, color, phase, haze) {
  const g = new THREE.CylinderGeometry(radius, radius, 1, 260, 14, true);
  const pos = g.attributes.position;
  const colors = [];
  const rock = new THREE.Color(color), snow = new THREE.Color(0xf4f8ff), mist = new THREE.Color(0xbcd9ee), c = new THREE.Color();
  const ridge = (a) => height * (0.55 + 0.25 * Math.sin(a * 7 + phase) + 0.14 * Math.sin(a * 17 + phase * 2) + 0.07 * Math.sin(a * 43));
  for (let i = 0; i < pos.count; i++) {
    const a = Math.atan2(pos.getZ(i), pos.getX(i));
    const level = pos.getY(i) + 0.5; // 0 chân núi, 1 đỉnh
    const peak = ridge(a);
    const crag = Math.sin(a * 61 + level * 9) * height * 0.025 * level;
    const pull = 1 - level * 0.16;
    const y = level * peak + crag - 3;
    pos.setXYZ(i, pos.getX(i) * pull, y, pos.getZ(i) * pull);
    const slope = THREE.MathUtils.clamp((ridge(a + 0.02 + level * 0.05) - ridge(a - 0.02 + level * 0.05)) / height * 3, -1, 1);
    const shade = 1 + slope * 0.3 + 0.07 * Math.sin(a * 190 + level * 40) * Math.sin(a * 77 - level * 23);
    c.copy(rock).multiplyScalar(shade).lerp(snow, smooth(height * 0.6, height * 0.72, y + crag * 2));
    c.lerp(mist, Math.min(1, haze + (1 - smooth(0, 0.8, level)) * (1 - haze)));
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false, toneMapped: false })));
}
mountains(285, 36, 0x3f6e3a, 1.2, 0.2);
mountains(330, 70, 0x4a6c96, 3.7, 0.3);

/* ---------- ngôi nhà vườn ---------- */
const solid = (geometry, material, x, y, z, parent) => {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
};
const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });
const plaster = std(0xffffff, { map: canvasTexture(256, speckle("#efe0c2", ["#e6d3b0", "#f7ebd2", "#dcc8a2"], 2600, 4), 1) });
const brick = std(0xffffff, { map: canvasTexture(128, (g, s) => {
  g.fillStyle = "#cbb9a5"; g.fillRect(0, 0, s, s);
  for (let r = 0; r < 8; r++) for (let c = -1; c < 4; c++) {
    g.fillStyle = `hsl(${rand(8, 18)} 52% ${rand(33, 46)}%)`;
    g.fillRect(c * 32 + (r % 2) * 16 + 1, r * 16 + 1, 30, 14);
  }
}, 1) });
const tiles = std(0xffffff, { map: canvasTexture(256, (g, s) => {
  g.fillStyle = "#6e2a1c"; g.fillRect(0, 0, s, s);
  for (let r = 0; r < 11; r++) for (let c = -1; c < 11; c++) {
    g.fillStyle = `hsl(${rand(8, 17)} ${rand(52, 68)}% ${rand(30, 45)}%)`;
    g.beginPath();
    g.roundRect(c * 25.6 + (r % 2) * 12.8 + 1, r * 23.3, 23.6, 24, [0, 0, 12, 12]);
    g.fill();
  }
}, 1) });
const trim = std(0xfbf7ef), wood = std(0x6f4427), glass = std(0x20384d, { roughness: 0.08, metalness: 0.7, emissive: 0x10202c });

function makeHouse() {
  const house = new THREE.Group();
  solid(new THREE.BoxGeometry(5.2, 2.8, 4), plaster, 0, 1.4, 0, house);
  solid(new THREE.BoxGeometry(5.35, 0.35, 4.15), std(0x8d8578), 0, 0.17, 0, house);
  const gable = new THREE.Shape().moveTo(-2.6, 0).lineTo(2.6, 0).lineTo(0, 1.9).closePath();
  const attic = new THREE.ExtrudeGeometry(gable, { depth: 4, bevelEnabled: false }).translate(0, 0, -2);
  attic.attributes.uv.array.forEach((v, i, a) => (a[i] = v * 0.3));
  solid(attic, plaster, 0, 2.8, 0, house);
  const slope = Math.atan2(1.9, 2.6), run = Math.hypot(2.6, 1.9) + 0.35;
  for (const s of [-1, 1]) {
    const roof = solid(new THREE.BoxGeometry(run, 0.14, 4.6), tiles, s * (Math.cos(slope) * run) / 2, 4.78 - (Math.sin(slope) * run) / 2, 0, house);
    roof.rotation.z = -s * slope;
  }
  solid(new THREE.CylinderGeometry(0.1, 0.1, 4.62, 8).rotateX(Math.PI / 2), std(0x7a2f20), 0, 4.82, 0, house);
  solid(new THREE.BoxGeometry(0.55, 1.6, 0.55), brick, 1.35, 4.35, -0.7, house);
  solid(new THREE.BoxGeometry(0.72, 0.12, 0.72), std(0x555050), 1.35, 5.2, -0.7, house);

  const window_ = (x, y, z) => {
    solid(new THREE.BoxGeometry(1.06, 1.06, 0.1), trim, x, y, z, house);
    solid(new THREE.BoxGeometry(0.9, 0.9, 0.1), glass, x, y, z + 0.03, house);
    solid(new THREE.BoxGeometry(0.06, 0.92, 0.12), trim, x, y, z + 0.05, house);
    solid(new THREE.BoxGeometry(0.92, 0.06, 0.12), trim, x, y, z + 0.05, house);
    solid(new THREE.BoxGeometry(1.2, 0.2, 0.28), wood, x, y - 0.66, z + 0.1, house);
    for (let i = 0; i < 14; i++) {
      solid(new THREE.IcosahedronGeometry(rand(0.06, 0.11), 0), std([0xff5f7e, 0xffd23f, 0xff8fb3, 0x3f8f2f][i % 4]), x + rand(-0.52, 0.52), y - 0.52 + rand(0, 0.1), z + 0.14, house);
    }
  };
  window_(-1.6, 1.55, 2.01);
  window_(1.6, 1.55, 2.01);
  window_(0, 3.45, 2.01);
  solid(new THREE.BoxGeometry(1.06, 1.95, 0.08), trim, 0, 1.32, 2.01, house);
  solid(new THREE.BoxGeometry(0.9, 1.85, 0.1), wood, 0, 1.27, 2.03, house);
  solid(new THREE.SphereGeometry(0.06, 10, 8), std(0xd9a93b, { metalness: 0.8, roughness: 0.3 }), 0.3, 1.25, 2.12, house);
  solid(new THREE.BoxGeometry(1.5, 0.18, 0.7), std(0x9b948a), 0, 0.28, 2.35, house);

  // hàng rào trắng và bụi hoa trước nhà
  for (let x = -4.6; x <= 4.6; x += 0.34) {
    if (Math.abs(x) < 0.9) continue;
    solid(new THREE.BoxGeometry(0.13, 0.85, 0.07), trim, x, 0.42, 4.2, house);
    solid(new THREE.ConeGeometry(0.09, 0.14, 4).rotateY(Math.PI / 4), trim, x, 0.91, 4.2, house);
  }
  for (const s of [-1, 1]) for (const y of [0.3, 0.65]) solid(new THREE.BoxGeometry(3.7, 0.09, 0.05), trim, s * 2.75, y, 4.15, house);
  const bush = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.55, 0.55), leafMaterial, 520);
  for (let i = 0; i < 520; i++) {
    const s = i % 2 ? 1 : -1;
    dummy.position.set(s * rand(1.1, 3.4), rand(0.1, 0.7), rand(2.2, 2.9));
    dummy.rotation.set(rand(-1, 1), rand(0, 6.3), rand(-1, 1));
    dummy.scale.setScalar(rand(0.7, 1.2));
    dummy.updateMatrix();
    bush.setMatrixAt(i, dummy.matrix);
  }
  bush.castShadow = true;
  house.add(bush);

  const sunflower = canvasTexture(128, (g) => {
    g.translate(64, 64);
    for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 16; i++) {
      g.save();
      g.rotate(((i + ring * 0.5) / 16) * Math.PI * 2);
      g.fillStyle = ring ? "#ffd21f" : "#f2a20c";
      g.beginPath(); g.ellipse(0, -40, 8, 23, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    g.fillStyle = "#5a3312";
    g.beginPath(); g.arc(0, 0, 25, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#8a5a22";
    for (let i = 0; i < 60; i++) g.fillRect(rand(-17, 17), rand(-17, 17), 3, 3);
  });
  const bloom = new THREE.MeshLambertMaterial({ map: sunflower, alphaTest: 0.5, side: THREE.DoubleSide, emissive: 0x332400 });
  const stalk = std(0x3f7a24);
  for (let i = 0; i < 22; i++) {
    const s = i % 2 ? 1 : -1;
    const x = s * rand(3, 4.8), z = rand(1.2, 3.6), h = rand(0.85, 1.6);
    solid(new THREE.CylinderGeometry(0.035, 0.05, h, 6), stalk, x, h / 2, z, house);
    solid(new THREE.PlaneGeometry(0.34, 0.2), leafMaterial, x + 0.12, h * 0.55, z, house).rotation.z = 0.5;
    solid(new THREE.PlaneGeometry(0.55, 0.55), bloom, x, h, z + 0.06, house).rotation.set(-0.25, rand(-0.4, 0.4), 0);
  }
  return house;
}
const houseSpot = new THREE.Group();
scene.add(houseSpot);
if (!P.modelHouse) houseSpot.add(makeHouse());

/* ---------- khói, chim, bướm, phấn hoa ---------- */
const puffTexture = canvasTexture(64, (g) => {
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(255,255,255,.9)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
});
for (let i = 0; i < 9; i++) {
  const puff = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTexture, transparent: true, depthWrite: false }));
  houseSpot.add(puff);
  updates.push((t) => {
    const k = (t * 0.11 + i / 9) % 1;
    puff.position.set(1.35 + k * k * 2.2 + Math.sin(k * 9 + i) * 0.12, 5.35 + k * 3.2, -0.7);
    puff.scale.setScalar(0.4 + k * 1.5);
    puff.material.opacity = 0.55 * Math.sin(Math.PI * k);
  });
}

function wingPair(material, outline) {
  const group = new THREE.Group();
  const wings = [-1, 1].map((s) => {
    const shape = new THREE.Shape();
    outline(shape, s);
    const wing = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), material);
    group.add(wing);
    return wing;
  });
  return { group, flap: (angle) => wings.forEach((w, i) => (w.rotation.z = (i ? 1 : -1) * angle)) };
}
const birdMaterial = std(0x2b3646, { side: THREE.DoubleSide });
for (let i = 0; i < 9; i++) {
  const bird = wingPair(birdMaterial, (p, s) => p.moveTo(0, 0.12).quadraticCurveTo(s * 0.55, 0.28, s * 0.95, -0.12).quadraticCurveTo(s * 0.45, 0.02, 0, -0.14));
  bird.group.add(new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6).scale(0.8, 0.7, 2.4), birdMaterial));
  bird.group.scale.setScalar(rand(0.55, 0.85));
  scene.add(bird.group);
  const radius = rand(9, 22), y = rand(8, 13), phase = rand(0, 6.3), speed = rand(0.09, 0.15);
  updates.push((t) => {
    const a = t * speed + phase;
    bird.group.position.set(Math.cos(a) * radius * 1.5, y + Math.sin(a * 3) * 0.7, -34 + Math.sin(a) * radius * 0.5);
    bird.group.rotation.y = Math.atan2(-Math.sin(a) * 1.5, Math.cos(a) * 0.5);
    bird.flap(Math.sin(t * 7 + phase) * 0.65);
  });
}
for (const [i, color] of [0xffa628, 0xff6fa5, 0xffffff, 0x66b8ff].entries()) {
  const butterfly = wingPair(new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, emissive: color, emissiveIntensity: 0.25 }), (p, s) =>
    p.moveTo(0, 0.02).bezierCurveTo(s * 0.1, 0.2, s * 0.24, 0.14, s * 0.16, 0).bezierCurveTo(s * 0.2, -0.12, s * 0.06, -0.14, 0, -0.04));
  scene.add(butterfly.group);
  const cx = (i - 1.5) * 2.6, phase = i * 1.9;
  updates.push((t) => {
    const x = cx + Math.sin(t * 0.37 + phase) * 1.8, z = -1.4 + Math.cos(t * 0.29 + phase) * 2.2;
    butterfly.group.position.set(x, heightAt(x, z) + 0.9 + Math.sin(t * 1.3 + phase) * 0.35, z);
    butterfly.group.rotation.y = t * 0.37 + phase;
    butterfly.flap(Math.abs(Math.sin(t * 11 + phase)) * 1.2);
  });
}
{
  const n = small ? 90 : 200;
  const pts = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) pts.set([rand(-12, 12), rand(0.3, 4.5), rand(-12, 7)], i * 3);
  const motes = new THREE.Points(
    new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(pts, 3)),
    new THREE.PointsMaterial({ map: puffTexture, size: 0.07, color: 0xfff2b0, transparent: true, depthWrite: false })
  );
  scene.add(motes);
  updates.push((t) => motes.position.set(Math.sin(t * 0.21) * 0.5, Math.sin(t * 0.33) * 0.25, 0));
}

/* ---------- hai chú mèo (và nhà): file .glb nếu có khai báo ---------- */
const catSpot = new THREE.Group();
scene.add(catSpot);
const loader = new GLTFLoader();
function loadModel(url, target, size, turn = 0) {
  if (!url) return;
  loader.load(url, (gltf) => {
    const model = gltf.scene;
    model.rotation.y = turn;
    // mẫu có khung xương phải đo theo tư thế thật của xương, không đo theo lưới gốc
    const measure = () => {
      model.updateMatrixWorld(true);
      model.traverse((o) => {
        if (o.isSkinnedMesh) { o.skeleton.update(); o.computeBoundingBox(); o.frustumCulled = false; }
      });
      return new THREE.Box3().setFromObject(model);
    };
    const box = measure();
    const dims = box.getSize(new THREE.Vector3());
    model.scale.setScalar(size / Math.max(dims.x, dims.y, dims.z));
    box.copy(measure());
    const centre = box.getCenter(new THREE.Vector3());
    model.position.set(-centre.x, -box.min.y, -centre.z);
    model.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    target.add(model);
    if (gltf.animations.length) {
      const mixer = new THREE.AnimationMixer(model);
      mixer.clipAction(gltf.animations[0]).play();
      let last = 0;
      updates.push((t) => { mixer.update(t - last); last = t; });
    }
    if (calm) frame(0);
  }, undefined, () => console.warn(`Không nạp được mẫu 3D: ${url}`));
}
if (P.modelCats) loadModel(P.modelCats, catSpot, 1.5, Number(P.modelCatsTurn) || 0);
else catSpot.add(makeCats(updates));
loadModel(P.modelHouse, houseSpot, 7);

/* ---------- chú chim đậu hót ---------- */
function makeSongbird() {
  const bird = new THREE.Group(), head = new THREE.Group();
  const blue = std(0x2f7fd0), orange = std(0xf28c38), dark = std(0x1d2733), beak = std(0xf2b01e);
  const ball = (material, x, y, z, sx, sy, sz, parent = bird) => {
    const m = solid(new THREE.SphereGeometry(1, 16, 12), material, x, y, z, parent);
    m.scale.set(sx, sy, sz);
    return m;
  };
  ball(blue, 0, 0.13, 0, 0.11, 0.085, 0.085);
  ball(orange, -0.035, 0.115, 0.012, 0.08, 0.068, 0.078);
  ball(dark, 0.14, 0.17, 0, 0.1, 0.018, 0.038).rotation.z = 0.45;
  for (const s of [-1, 1]) {
    ball(dark, 0.025, 0.14, s * 0.078, 0.075, 0.042, 0.016).rotation.z = 0.25;
    solid(new THREE.CylinderGeometry(0.006, 0.006, 0.07, 5), dark, 0, 0.035, s * 0.03, bird);
    ball(dark, -0.045, 0.028, s * 0.045, 0.011, 0.011, 0.011, head);
  }
  head.position.set(-0.075, 0.2, 0);
  ball(blue, 0, 0, 0, 0.058, 0.055, 0.055, head);
  head.children.forEach((eye) => { if (eye.material === dark) eye.position.set(-0.035, 0.012, Math.sign(eye.position.z) * 0.045); });
  const tip = solid(new THREE.ConeGeometry(0.018, 0.06, 8), beak, -0.078, -0.005, 0, head);
  tip.rotation.z = Math.PI / 2;
  bird.add(head);
  return { bird, head, tip };
}
const noteTexture = canvasTexture(64, (g) => {
  g.fillStyle = "#fff";
  g.font = "bold 52px serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("♪", 32, 34);
});
const perch = new THREE.Group();
scene.add(perch);
{
  const { bird, head, tip } = makeSongbird();
  perch.add(bird);
  updates.push((t) => {
    const singing = t % 6 < 2.4;
    bird.position.y = Math.max(0, Math.sin(t * 9)) * (t % 7 > 6.3 ? 0.09 : 0);
    head.rotation.z = singing ? -0.35 - Math.abs(Math.sin(t * 16)) * 0.15 : Math.sin(t * 1.4) * 0.12;
    tip.scale.x = singing ? 1 + Math.abs(Math.sin(t * 16)) * 0.6 : 1;
  });
  for (let i = 0; i < 3; i++) {
    const note = new THREE.Sprite(new THREE.SpriteMaterial({ map: noteTexture, transparent: true, depthWrite: false }));
    note.scale.setScalar(0.16);
    perch.add(note);
    updates.push((t) => {
      const k = (t % 6) / 2.4 - i * 0.22;
      note.visible = k > 0 && k < 1;
      note.position.set(-0.15 - k * 0.3 + Math.sin(k * 8 + i) * 0.06, 0.32 + k * 0.6, 0);
      note.material.opacity = Math.sin(Math.PI * Math.max(0, Math.min(1, k)));
    });
  }
}

/* ---------- máy quay và bố cục theo màn hình ---------- */
const eye = new THREE.Vector3(0, 3.1, 10), aim = new THREE.Vector3(0, 2.05, -4);
const pointer = { x: 0, y: 0 };
addEventListener("pointermove", (e) => {
  pointer.x = e.clientX / innerWidth - 0.5;
  pointer.y = e.clientY / innerHeight - 0.5;
});

// đặt vật theo tỉ lệ bề ngang màn hình (-1 mép trái, 1 mép phải) để luôn nằm hai bên thẻ
function put(object, across, z, lift = 0) {
  const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect * (eye.z - z);
  const x = across * half;
  object.position.set(x, heightAt(x, z) + lift, z);
}
function layout() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.fov = camera.aspect < 1 ? 62 : 45;
  camera.updateProjectionMatrix();
  const tall = camera.aspect < 1;
  put(houseSpot, tall ? -0.55 : -0.68, -17);
  houseSpot.rotation.y = 0.38;
  houseSpot.scale.setScalar(tall ? 0.62 : 1);
  put(bigTree, tall ? 0.78 : 0.76, -9);
  bigTree.scale.setScalar(tall ? 0.72 : 1);
  put(catSpot, tall ? 0.05 : 0.6, tall ? 4 : 2.9);
  catSpot.scale.setScalar(P.modelCats ? 1 : tall ? 2.4 : 3.7);
  catSpot.rotation.y = tall ? 0 : -0.2;
  put(perch, tall ? -0.6 : 0.89, tall ? 2.6 : 3, 0.06);
  perch.scale.setScalar(tall ? 0.9 : 1.15);
  clearings.value[0].set(catSpot.position.x, catSpot.position.z + 0.5, tall ? 0.9 : 1.2, 1.2);
  clearings.value[1].set(perch.position.x, perch.position.z + 0.2, 0.4, 0.5);
}

function frame(t) {
  time.value = t;
  for (const update of updates) update(t);
  camera.position.set(eye.x + pointer.x * 0.7 + Math.sin(t * 0.13) * 0.12, eye.y - pointer.y * 0.35, eye.z);
  camera.lookAt(aim);
  renderer.render(scene, camera);
}

layout();
addEventListener("resize", () => { layout(); if (calm) frame(0); });
holder.classList.add("ready");
if (calm) frame(0);
else {
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => frame(clock.getElapsedTime()));
}
window.scene3d = { renderer, frame };
