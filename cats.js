/*
  Mèo đen và mèo trắng ngồi tựa đầu vào nhau, dựng hoàn toàn bằng code:
  hình khối liền (trường khoảng cách + "surface nets") phủ nhiều lớp lông ngắn nằm xuôi.
*/
import * as THREE from "three";

const phone = Math.min(screen.width, screen.height) < 700;

/* ---------- khối cơ bản ---------- */
const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
const ellipsoid = (x, y, z, c, r) => {
  const dx = (x - c[0]) / r[0], dy = (y - c[1]) / r[1], dz = (z - c[2]) / r[2];
  const k0 = Math.hypot(dx, dy, dz), k1 = Math.hypot(dx / r[0], dy / r[1], dz / r[2]);
  return k1 ? (k0 * (k0 - 1)) / k1 : -Math.min(r[0], r[1], r[2]);
};
// đoạn thẳng bo tròn, bán kính đổi dần; flat > 1 thì dẹt theo chiều sâu
const cone = (x, y, z, a, b, ra, rb, flat = 1) => {
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = (b[2] - a[2]) * flat;
  const pax = x - a[0], pay = y - a[1], paz = (z - a[2]) * flat;
  const h = Math.min(1, Math.max(0, (pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz)));
  return (Math.hypot(pax - bax * h, pay - bay * h, paz - baz * h) - (ra + (rb - ra) * h)) / flat;
};

/* ---------- dựng lưới từ trường khoảng cách ---------- */
function surface(sdf, min, max, cell, paint, flow) {
  const [nx, ny, nz] = [0, 1, 2].map((i) => Math.ceil((max[i] - min[i]) / cell) + 1);
  const field = new Float32Array(nx * ny * nz);
  const at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++)
    field[at(i, j, k)] = sdf(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell);

  const ids = new Int32Array(nx * ny * nz).fill(-1);
  const positions = [], normals = [], colors = [], fur = [], comb = [], index = [];
  const corners = [...Array(8)].map((_, n) => [n & 1, (n >> 1) & 1, (n >> 2) & 1]);
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const e = cell * 0.5, color = new THREE.Color(), lay = new THREE.Vector3(), normal = new THREE.Vector3();

  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const values = corners.map(([a, b, c]) => field[at(i + a, j + b, k + c)]);
    const inside = values.filter((d) => d < 0).length;
    if (inside === 0 || inside === 8) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (const [p, q] of edges) {
      if (values[p] < 0 === values[q] < 0) continue;
      const t = values[p] / (values[p] - values[q]);
      x += corners[p][0] + (corners[q][0] - corners[p][0]) * t;
      y += corners[p][1] + (corners[q][1] - corners[p][1]) * t;
      z += corners[p][2] + (corners[q][2] - corners[p][2]) * t;
      n++;
    }
    x = min[0] + (i + x / n) * cell;
    y = min[1] + (j + y / n) * cell;
    z = min[2] + (k + z / n) * cell;
    ids[at(i, j, k)] = positions.length / 3;
    positions.push(x, y, z);
    normal.set(sdf(x + e, y, z) - sdf(x - e, y, z), sdf(x, y + e, z) - sdf(x, y - e, z), sdf(x, y, z + e) - sdf(x, y, z - e)).normalize();
    normals.push(normal.x, normal.y, normal.z);

    fur.push(paint(x, y, z, color));
    // che khuất: khe và nách tối hơn, giúp nhìn ra khối
    let shade = 0;
    for (const [d, w] of [[0.008, 0.45], [0.022, 0.35], [0.05, 0.2]])
      shade += w * Math.min(1, Math.max(0, (d - sdf(x + normal.x * d, y + normal.y * d, z + normal.z * d)) / d));
    color.multiplyScalar(1 - 0.7 * shade);
    colors.push(color.r, color.g, color.b);

    // hướng lông nằm, ép sát theo bề mặt
    flow(x, y, z, lay);
    lay.addScaledVector(normal, -lay.dot(normal));
    if (lay.lengthSq() > 1e-8) lay.normalize();
    comb.push(lay.x, lay.y, lay.z);
  }

  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) index.push(a, c, b, a, d, c);
    else index.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const here = field[at(i, j, k)] < 0;
    if (here !== field[at(i + 1, j, k)] < 0) quad(ids[at(i, j - 1, k - 1)], ids[at(i, j, k - 1)], ids[at(i, j, k)], ids[at(i, j - 1, k)], !here);
    if (here !== field[at(i, j + 1, k)] < 0) quad(ids[at(i - 1, j, k - 1)], ids[at(i - 1, j, k)], ids[at(i, j, k)], ids[at(i, j, k - 1)], !here);
    if (here !== field[at(i, j, k + 1)] < 0) quad(ids[at(i - 1, j - 1, k)], ids[at(i, j - 1, k)], ids[at(i, j, k)], ids[at(i - 1, j, k)], !here);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  g.setAttribute("fur", new THREE.Float32BufferAttribute(fur, 1));
  g.setAttribute("comb", new THREE.Float32BufferAttribute(comb, 3));
  g.setIndex(index);
  return g;
}

/* ---------- lông ---------- */
const LAYERS = phone ? 12 : 22;
function furMaterial({ rim, sheen, glow }) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: glow });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.rim = { value: new THREE.Vector3(...rim) };
    shader.uniforms.sheen = { value: new THREE.Vector3(...sheen) };
    shader.vertexShader = "attribute float fur;\nattribute vec3 comb;\nvarying float vH;\nvarying vec3 vP;\n" + shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
       vH = float(gl_InstanceID) / ${(LAYERS - 1).toFixed(1)};
       vP = position;
       transformed += (normal * 0.5 + comb * 1.45) * fur * vH;
       transformed.y -= fur * vH * vH * 0.25;`
    );
    shader.fragmentShader = `uniform vec3 rim;\nuniform vec3 sheen;\nvarying float vH;\nvarying vec3 vP;
      float strand(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }\n` +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
           vec3 q = mat3(0.36, 0.80, -0.48, -0.48, 0.60, 0.64, 0.80, 0.0, 0.60) * vP;
           q *= ${phone ? "440.0" : "650.0"};
           float s = strand(floor(q));
           if (vH > 0.0 && (s < vH * 0.82 || length(fract(q) - 0.5) > 0.86 - vH * 0.4)) discard;
           diffuseColor.rgb *= mix(0.83, 1.08, vH) * (1.0 + (s - 0.5) * 0.18);`
        )
        .replace(
          "#include <opaque_fragment>",
          `vec3 toEye = normalize(vViewPosition);
           outgoingLight += rim * pow(1.0 - clamp(abs(dot(normal, toEye)), 0.0, 1.0), 2.0) * (0.3 + 0.7 * vH);
           #if NUM_DIR_LIGHTS > 0
             vec3 halfway = normalize(directionalLights[0].direction + toEye);
             outgoingLight += sheen * pow(max(dot(normal, halfway), 0.0), 9.0) * (0.25 + s);
           #endif
           #include <opaque_fragment>`
        );
  };
  return material;
}
const shadowOnly = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
function furry(geometry, material) {
  const coat = new THREE.InstancedMesh(geometry, material, LAYERS);
  const identity = new THREE.Matrix4();
  for (let i = 0; i < LAYERS; i++) coat.setMatrixAt(i, identity);
  coat.receiveShadow = true;
  coat.frustumCulled = false;
  const shadow = new THREE.Mesh(geometry, shadowOnly); // chỉ để đổ bóng, không phải vẽ lại mọi lớp
  shadow.castShadow = true;
  coat.add(shadow);
  return coat;
}

/* ---------- mắt ---------- */
function irisTexture([inner, middle, outer]) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = "#100a07";
  g.fillRect(0, 0, 128, 128);
  const grad = g.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.6, middle);
  grad.addColorStop(0.93, outer);
  grad.addColorStop(1, "#100a07");
  g.fillStyle = grad;
  g.beginPath(); g.arc(64, 64, 60, 0, Math.PI * 2); g.fill();
  for (let i = 0; i < 110; i++) {
    const a = (i / 110) * Math.PI * 2, r = 22 + ((i * 37) % 29);
    g.strokeStyle = i % 2 ? "rgba(255,255,220,.22)" : "rgba(40,20,0,.25)";
    g.beginPath(); g.moveTo(64 + Math.cos(a) * 14, 64 + Math.sin(a) * 14); g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); g.stroke();
  }
  g.fillStyle = "#030202";
  g.beginPath(); g.ellipse(64, 64, 20, 46, 0, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const eyeball = new THREE.SphereGeometry(1, 28, 20);
{
  // trải ảnh tròng mắt thẳng từ phía trước
  const pos = eyeball.attributes.position, uv = eyeball.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) * 0.5 + 0.5, pos.getY(i) * 0.5 + 0.5);
}

/* ---------- một chú mèo ---------- */
const hex = (h) => new THREE.Color(h);
const near = (x, y, z, c, r) => Math.max(0, 1 - Math.hypot(x - c[0], y - c[1], z - c[2]) / r);
const mottle = (x, y, z) => (Math.sin(x * 91 + z * 53) + Math.sin(y * 77 - x * 41) + Math.sin(z * 83 + y * 29)) / 3;

function makeCat(look) {
  const coat = hex(look.coat), skin = hex(look.skin), liner = hex(look.liner);
  const material = furMaterial(look);
  const cat = new THREE.Group();

  /* thân ngồi: ngực, vai, đùi sau gập, hai chân trước thẳng */
  const body = (x, y, z) => {
    const ax = Math.abs(x);
    let d = ellipsoid(x, y, z, [0, 0.084, -0.075], [0.078, 0.084, 0.092]);
    d = smin(d, cone(x, y, z, [0, 0.098, -0.06], [0, 0.21, 0.02], 0.079, 0.056), 0.045);
    d = smin(d, ellipsoid(x, y, z, [0, 0.182, 0.043], [0.053, 0.08, 0.05]), 0.03);
    d = smin(d, ellipsoid(ax, y, z, [0.032, 0.19, 0.035], [0.028, 0.055, 0.042]), 0.022);
    d = smin(d, cone(x, y, z, [0, 0.215, 0.033], [0, 0.295, 0.052], 0.047, 0.035), 0.028);
    d = smin(d, ellipsoid(ax, y, z, [0.062, 0.074, -0.048], [0.036, 0.07, 0.082]), 0.016); // đùi
    d = smin(d, cone(ax, y, z, [0.08, 0.033, -0.075], [0.083, 0.017, 0.022], 0.027, 0.016), 0.01); // cổ chân sau
    d = smin(d, ellipsoid(ax, y, z, [0.084, 0.012, 0.034], [0.022, 0.014, 0.034]), 0.008); // bàn chân sau
    d = smin(d, cone(ax, y, z, [0.031, 0.165, 0.063], [0.029, 0.082, 0.088], 0.027, 0.018), 0.016); // cánh tay
    d = smin(d, cone(ax, y, z, [0.029, 0.082, 0.088], [0.029, 0.022, 0.096], 0.018, 0.0148), 0.007);
    d = smin(d, ellipsoid(ax, y, z, [0.03, 0.0135, 0.108], [0.021, 0.0155, 0.026]), 0.008); // bàn chân trước
    for (const toe of [-0.0115, 0, 0.0115])
      d = smin(d, ellipsoid(ax, y, z, [0.03 + toe, 0.009, 0.129 - Math.abs(toe) * 0.35], [0.0066, 0.009, 0.0095]), 0.0035);
    return Math.max(d, -y);
  };
  const torso = furry(surface(body, [-0.125, -0.008, -0.18], [0.125, 0.35, 0.15], phone ? 0.0068 : 0.0054, (x, y, z, out) => {
    out.copy(coat).multiplyScalar(1 + mottle(x, y, z) * 0.1);
    out.multiplyScalar(1 - near(x, y, z, [0, 0.275, 0.09], 0.075) * 0.45); // bóng dưới cằm
    out.multiplyScalar(0.72 + 0.28 * Math.min(1, y / 0.055));
    const paw = y < 0.034 && z > 0.02;
    const chest = near(x, y, z, [0, 0.2, 0.09], 0.09);
    return paw ? 0.0035 : y < 0.085 && z > 0.07 ? 0.0055 : 0.0095 + chest * 0.006;
  }, (x, y, z, lay) => {
    if (y < 0.16 && z > 0.065) lay.set(0, -1, 0.05);
    else if (Math.abs(x) > 0.045 && y < 0.13) lay.set(0, -0.6, -1);
    else lay.set(x * 1.5, -1, -0.55);
  }), material);
  cat.add(torso);

  /* đầu */
  const head = new THREE.Group();
  head.position.set(-look.side * 0.008, 0.283, 0.052);
  head.scale.setScalar(1.07);
  const EYE = [0.0215, 0.04, 0.0368];
  const earInner = (ax, y, z) => cone(ax, y, z, [0.032, 0.07, 0.012], [0.0475, 0.113, 0.003], 0.0125, 0.001, 1.4);
  const skull = (x, y, z) => {
    const ax = Math.abs(x);
    let d = ellipsoid(x, y, z, [0, 0.036, -0.002], [0.049, 0.045, 0.049]);
    d = smin(d, ellipsoid(ax, y, z, [0.025, 0.018, 0.015], [0.031, 0.025, 0.031]), 0.018); // má
    d = smin(d, ellipsoid(ax, y, z, [0.02, 0.053, 0.031], [0.02, 0.012, 0.017]), 0.012); // gờ mày
    d = smin(d, cone(x, y, z, [0, 0.047, 0.033], [0, 0.025, 0.056], 0.0135, 0.0095), 0.011); // sống mũi
    d = smin(d, ellipsoid(ax, y, z, [0.0092, 0.0125, 0.051], [0.0145, 0.0115, 0.0135]), 0.007); // mõm
    d = smin(d, ellipsoid(x, y, z, [0, -0.0015, 0.043], [0.0135, 0.0095, 0.0145]), 0.007); // cằm
    d = smin(d, cone(ax, y, z, [0.029, 0.064, 0], [0.051, 0.129, -0.008], 0.0245, 0.0018, 2.3), 0.008); // tai
    d = Math.max(d, -earInner(ax, y, z));
    return Math.max(d, -ellipsoid(ax, y, z, [EYE[0], EYE[1], 0.051], [0.0114, 0.0078, 0.0135])); // hốc mắt
  };
  head.add(furry(surface(skull, [-0.082, -0.02, -0.062], [0.082, 0.14, 0.082], phone ? 0.0046 : 0.0036, (x, y, z, out) => {
    const ax = Math.abs(x);
    out.copy(coat).multiplyScalar(1 + mottle(x, y, z) * 0.08);
    const rimEye = Math.hypot((ax - EYE[0]) / 0.0114, (y - EYE[1]) / 0.0078);
    const atFront = z > 0.028;
    if (atFront && rimEye < 1.34) out.copy(liner);
    const inner = y > 0.068 && earInner(ax, y, z) < 0.0035 && z > -0.006;
    if (inner) out.copy(skin);
    if (near(ax, y, z, [0.009, 0.012, 0.064], 0.016) > 0.25) out.lerp(skin, 0.18);
    if (atFront && rimEye < 1.7) return 0.0009;
    if (inner) return 0.0016;
    if (z > 0.052) return 0.0018;
    if (y > 0.09) return 0.003;
    return z > 0.03 ? 0.003 : 0.0052 + near(ax, y, z, [0.05, 0.015, 0.01], 0.035) * 0.006;
  }, (x, y, z, lay) => lay.set(x, y - 0.026, z - 0.076).normalize()), material));

  const piece = (mat, geometry, x, y, z, sx, sy, sz) => {
    const m = new THREE.Mesh(geometry, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    head.add(m);
    return m;
  };
  const iris = irisTexture(look.iris);
  const eyeMaterial = new THREE.MeshStandardMaterial({ map: iris, emissiveMap: iris, emissive: 0xffffff, emissiveIntensity: 0.05, roughness: 0.04 });
  const lidMaterial = new THREE.MeshLambertMaterial({ color: coat.clone().multiplyScalar(0.8) });
  const glint = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const lids = [];
  for (const s of [-1, 1]) {
    const eye = piece(eyeMaterial, eyeball, s * EYE[0], EYE[1], EYE[2], 0.012, 0.012, 0.012);
    eye.rotation.y = s * 0.27;
    eye.rotation.z = s * 0.14; // mắt hơi xếch
    piece(glint, eyeball, s * EYE[0] - 0.0035, EYE[1] + 0.0037, 0.0489, 0.0015, 0.0015, 0.0006);
    const lid = piece(lidMaterial, eyeball, s * EYE[0], EYE[1], EYE[2] + 0.0006, 0.0125, 0.0125, 0.0125);
    lid.visible = false;
    lids.push(lid);
  }
  const noseMaterial = new THREE.MeshStandardMaterial({ color: look.nose, roughness: 0.45 });
  const outline = new THREE.Shape().moveTo(-0.0072, 0.0026).quadraticCurveTo(0, 0.0056, 0.0072, 0.0026).quadraticCurveTo(0.004, -0.004, 0, -0.0048).quadraticCurveTo(-0.004, -0.004, -0.0072, 0.0026);
  const noseGeometry = new THREE.ExtrudeGeometry(outline, { depth: 0.003, bevelEnabled: true, bevelSize: 0.0012, bevelThickness: 0.0015, bevelSegments: 2 });
  piece(noseMaterial, noseGeometry, 0, 0.0222, 0.0636, 0.85, 0.85, 0.85).rotation.x = -0.25;

  const line = (color, opacity, points) => head.add(new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false })
  ));
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  for (const s of [-1, 1]) {
    line(look.mouth, 0.85, [V(0, 0.018, 0.0685), V(0, 0.0105, 0.0668), V(s * 0.006, 0.0068, 0.0655), V(s * 0.0135, 0.0075, 0.0605)]);
    for (let i = 0; i < 6; i++) {
      const y = 0.019 - i * 0.0024, from = V(s * (0.011 + (i % 3) * 0.004), y, 0.062);
      line(0xf4f1ea, 0.35 + (i % 2) * 0.2, new THREE.QuadraticBezierCurve3(from, V(s * 0.055, y + 0.009 - i * 0.003, 0.068), V(s * (0.088 + (i % 3) * 0.009), y + 0.004 - i * 0.0085, 0.038)).getPoints(14));
    }
    for (let i = 0; i < 3; i++) {
      const from = V(s * (0.016 + i * 0.006), 0.055, 0.049 - i * 0.002);
      line(0xf4f1ea, 0.3, new THREE.QuadraticBezierCurve3(from, V(from.x + s * 0.008, 0.076, 0.058), V(from.x + s * (0.022 + i * 0.006), 0.082, 0.048)).getPoints(10));
    }
    for (let i = 0; i < 7; i++) {
      // lông tơ trong vành tai
      const base = V(s * (0.026 + i * 0.0022), 0.07 + i * 0.0026, 0.013 - i * 0.001);
      line(look.tuft, 0.3, [base, V(base.x + s * 0.007, base.y + 0.017, base.z + 0.008)]);
    }
  }
  cat.add(head);

  /* đuôi quấn ra trước chân */
  const tail = new THREE.Group();
  const root = [look.side * 0.02, 0.045, -0.15];
  tail.position.set(...root);
  const path = new THREE.CatmullRomCurve3([[0.02, 0.045, -0.15], [0.095, 0.022, -0.125], [0.128, 0.021, -0.03], [0.118, 0.02, 0.068], [0.075, 0.019, 0.135], [0.018, 0.018, 0.158]]
    .map(([x, y, z]) => new THREE.Vector3(look.side * x - root[0], y - root[1], z - root[2])));
  const points = path.getPoints(20).map((p) => p.toArray());
  const tailShape = (x, y, z) => {
    let d = 1;
    for (let i = 0; i < 20; i++) d = Math.min(d, cone(x, y, z, points[i], points[i + 1], 0.0235 - i * 0.00045, 0.02305 - i * 0.00045));
    return d;
  };
  const low = [0, 1, 2].map((i) => Math.min(...points.map((p) => p[i])) - 0.034);
  const high = [0, 1, 2].map((i) => Math.max(...points.map((p) => p[i])) + 0.034);
  tail.add(furry(surface(tailShape, low, high, phone ? 0.0072 : 0.0058, (x, y, z, out) => {
    out.copy(coat).multiplyScalar(1 + mottle(x, y, z) * 0.1);
    return 0.0135;
  }, (x, y, z, lay) => {
    let best = 1, at = 0;
    for (let i = 0; i < 20; i++) {
      const d = cone(x, y, z, points[i], points[i + 1], 0, 0);
      if (d < best) { best = d; at = i; }
    }
    lay.set(points[at + 1][0] - points[at][0], points[at + 1][1] - points[at][1], points[at + 1][2] - points[at][2]).normalize();
  }), material));
  cat.add(tail);

  return { cat, torso, head, tail, lids };
}

export function makeCats(updates) {
  const group = new THREE.Group();
  const looks = [
    { side: -1, coat: 0x201c21, skin: 0x4a2f33, liner: 0x050405, nose: 0x1c1416, mouth: 0x050405, tuft: 0x6d6468,
      iris: ["#d9c15a", "#b8841c", "#5c3f0c"], rim: [0.075, 0.095, 0.14], sheen: [0.075, 0.068, 0.062], glow: 0x000000 },
    { side: 1, coat: 0xd9d5cd, skin: 0xe2969b, liner: 0x9d8d86, nose: 0xd98189, mouth: 0x9a6360, tuft: 0xffffff,
      iris: ["#bfdce6", "#5f97b5", "#294f6b"], rim: [0.16, 0.19, 0.25], sheen: [0.05, 0.045, 0.04], glow: 0x17140f }
  ];
  looks.forEach((look, i) => {
    const { cat, torso, head, tail, lids } = makeCat(look);
    cat.position.x = look.side * 0.109;
    cat.position.z = look.side * 0.008;
    cat.rotation.set(0, -look.side * 0.16, look.side * 0.055); // nghiêng vào nhau
    group.add(cat);
    updates.push((t) => {
      const breath = 1 + Math.sin(t * 2.1 + i * 2.4) * 0.006;
      torso.scale.set(breath, 1, breath);
      head.rotation.z = look.side * (0.17 + Math.sin(t * 0.55 + i * 2) * 0.035);
      head.rotation.y = look.side * 0.03 + Math.sin(t * 0.31 + i * 3) * 0.1;
      head.rotation.x = Math.sin(t * 0.43 + i) * 0.04;
      tail.rotation.y = Math.pow(Math.max(0, Math.sin(t * 0.9 + i * 2.7)), 6) * 0.09 * Math.sin(t * 7);
      const blink = (t + i * 2.3) % 5.3 < 0.14;
      for (const lid of lids) lid.visible = blink;
    });
  });
  // bóng mềm dưới chân
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d");
  const fade = ctx.createRadialGradient(32, 32, 6, 32, 32, 32);
  fade.addColorStop(0, "rgba(0,0,0,.6)");
  fade.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.42).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  shadow.position.set(0, 0.008, -0.01);
  group.add(shadow);
  return group;
}
