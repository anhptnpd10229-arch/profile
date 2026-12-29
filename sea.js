/*
  Thuyền sáng đèn trôi chậm ở chân trời và ngọn hải đăng quét sáng, vẽ đè lên ảnh/video nền.
  Mục "horizon" trong config.js là vị trí đường chân trời của nền (0 = mép trên, 1 = mép dưới);
  để trống thì không vẽ.
*/
(() => {
  const horizon = Number(window.PROFILE.horizon);
  const media = document.querySelector("#scene video, #scene img");
  if (!horizon || !media) return;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const canvas = document.createElement("canvas");
  canvas.className = "effects";
  canvas.setAttribute("aria-hidden", "true");
  document.body.append(canvas);
  const g = canvas.getContext("2d");
  const resize = () => {
    const ratio = Math.min(devicePixelRatio, 2);
    canvas.width = innerWidth * ratio;
    canvas.height = innerHeight * ratio;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
  };
  resize();
  addEventListener("resize", resize);

  // vị trí thật của khung hình trên màn hình (video được phóng to và cắt theo object-fit: cover)
  function picture() {
    const r = media.getBoundingClientRect();
    const w = media.videoWidth || media.naturalWidth, h = media.videoHeight || media.naturalHeight;
    if (!w) return null;
    const scale = Math.max(r.width / w, r.height / h);
    const [, py] = getComputedStyle(media).objectPosition.split(" ").map((v) => parseFloat(v) / 100);
    return {
      sea: r.top + (r.height - h * scale) * py + horizon * h * scale,
      size: h * scale,
      left: Math.max(0, r.left),
      right: Math.min(innerWidth, r.right)
    };
  }

  const shape = (color, points) => {
    g.fillStyle = color;
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.fill();
  };
  const glow = (x, y, radius, alpha) => {
    const fill = g.createRadialGradient(x, y, 0, x, y, radius);
    fill.addColorStop(0, `rgba(255,224,160,${alpha})`);
    fill.addColorStop(1, "rgba(255,190,100,0)");
    g.fillStyle = fill;
    g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  };
  // vệt đèn lung linh trên mặt nước
  const shimmer = (x, y, width, t) => {
    for (let i = 1; i <= 5; i++) {
      const w = width * (1 - i / 8) * (0.7 + 0.3 * Math.sin(t * 2.3 + i * 1.9));
      g.fillStyle = `rgba(255,200,125,${0.42 / Math.sqrt(i)})`;
      g.fillRect(x - w / 2 + Math.sin(t * 1.7 + i) * 2, y + i * width * 0.17, w, 1.2);
    }
  };

  function lighthouse(x, y, h, size, t) {
    const lamp = y - h * 0.82;
    // hai luồng sáng đối nhau xoay quanh đỉnh tháp
    const angle = t * 0.75;
    g.globalCompositeOperation = "lighter";
    for (const turn of [angle, angle + Math.PI]) {
      const reach = size * 0.55 * Math.cos(turn), towardViewer = Math.sin(turn);
      const beam = g.createLinearGradient(x, lamp, x + reach, lamp);
      beam.addColorStop(0, `rgba(255,232,180,${0.3 + 0.16 * towardViewer})`);
      beam.addColorStop(1, "rgba(255,232,180,0)");
      const spread = Math.abs(reach) * 0.075 + 1;
      g.fillStyle = beam;
      g.beginPath();
      g.moveTo(x, lamp);
      g.lineTo(x + reach, lamp - spread);
      g.lineTo(x + reach, lamp + spread);
      g.fill();
      if (towardViewer > 0.93) glow(x, lamp, h * (0.2 + (towardViewer - 0.93) * 9), 0.7);
    }
    g.globalCompositeOperation = "source-over";

    g.fillStyle = "#1b1f2e";
    g.beginPath();
    g.ellipse(x, y + 1, h * 0.34, h * 0.075, 0, 0, Math.PI * 2);
    g.fill();
    const tower = (from, to, color) => {
      const half = (k) => h * (0.11 - 0.045 * k), level = (k) => y - h * 0.72 * k;
      shape(color, [[x - half(from), level(from)], [x + half(from), level(from)], [x + half(to), level(to)], [x - half(to), level(to)]]);
    };
    tower(0, 1, "#b9b2b2");
    tower(0.2, 0.4, "#7d3f3c");
    tower(0.62, 0.82, "#7d3f3c");
    g.fillStyle = "#171a26";
    g.fillRect(x - h * 0.1, y - h * 0.75, h * 0.2, h * 0.035);
    glow(x, lamp, h * 0.24, 0.85);
    g.fillStyle = "#fff0c2";
    g.fillRect(x - h * 0.05, y - h * 0.88, h * 0.1, h * 0.13);
    shape("#171a26", [[x - h * 0.09, y - h * 0.88], [x, y - h], [x + h * 0.09, y - h * 0.88]]);
    shimmer(x, y, h * 0.3, t);
  }

  function boat(x, y, length, facing, t) {
    g.save();
    g.translate(x, y + Math.sin(t * 1.4) * 1.1);
    g.scale(facing, 1);
    g.rotate(Math.sin(t * 1.1) * 0.025);
    const L = length;
    shape("#151825", [[-L * 0.5, -L * 0.11], [L * 0.54, -L * 0.13], [L * 0.36, L * 0.055], [-L * 0.42, L * 0.055]]);
    g.fillStyle = "#262b3d";
    g.fillRect(-L * 0.24, -L * 0.24, L * 0.38, L * 0.135);
    g.fillStyle = "#ffd58a";
    for (let i = 0; i < 3; i++) g.fillRect(-L * 0.2 + i * L * 0.115, -L * 0.21, L * 0.07, L * 0.065);
    glow(-L * 0.05, -L * 0.17, L * 0.3, 0.35);
    g.strokeStyle = "rgba(20,22,34,.9)";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(L * 0.04, -L * 0.24);
    g.lineTo(L * 0.04, -L * 0.52);
    g.moveTo(-L * 0.46, -L * 0.11);
    g.lineTo(L * 0.04, -L * 0.52);
    g.lineTo(L * 0.5, -L * 0.13);
    g.stroke();
    // dây đèn nhấp nháy từ đỉnh cột ra mũi và đuôi thuyền
    for (const [ex, ey] of [[-L * 0.46, -L * 0.11], [L * 0.5, -L * 0.13]]) {
      for (let i = 0; i <= 4; i++) {
        const k = i / 4.6;
        const bx = L * 0.04 + (ex - L * 0.04) * k, by = -L * 0.52 + (ey + L * 0.52) * k;
        const on = 0.65 + 0.35 * Math.sin(t * 3 + i * 1.7 + ex);
        glow(bx, by, L * 0.055, 0.7 * on);
        g.fillStyle = `rgba(255,236,190,${on})`;
        g.fillRect(bx - 0.8, by - 0.8, 1.6, 1.6);
      }
    }
    shimmer(0, L * 0.02, L * 0.55, t);
    g.restore();
  }

  const PERIOD = 60; // số giây để thuyền đi hết một lượt
  function frame(ms) {
    const t = calm ? 12 : ms / 1000;
    g.clearRect(0, 0, innerWidth, innerHeight);
    const p = picture();
    // đang xem thẻ trên điện thoại, chân trời bị thẻ che thì thẻ tự nằm đè lên
    if (p) {
      lighthouse(p.left + (p.right - p.left) * 0.1, p.sea, p.size * 0.09, p.size, t);
      const lap = Math.floor(t / PERIOD), facing = lap % 2 ? -1 : 1;
      let k = (t / PERIOD + 0.3) % 1;
      if (facing < 0) k = 1 - k;
      const length = p.size * 0.075;
      boat(p.left - length + k * (p.right - p.left + length * 2), p.sea + p.size * 0.004, length, facing, t);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
