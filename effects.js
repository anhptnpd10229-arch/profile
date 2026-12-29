/*
  Hiệu ứng nhẹ: đom đóm, sao băng, chạm vào nền hiện dấu chân mèo và tim,
  lời chào theo giờ, các mục trong thẻ hiện lần lượt.
*/
(() => {
  const hour = new Date().getHours();
  const greet = document.createElement("p");
  greet.className = "greet";
  greet.textContent =
    hour < 5 ? "Khuya rồi, nghỉ sớm nhé 🌙" :
    hour < 11 ? "Chào buổi sáng ☀️" :
    hour < 14 ? "Buổi trưa vui vẻ 🍚" :
    hour < 18 ? "Chào buổi chiều 🌤️" : "Chào buổi tối 🌙";
  document.getElementById("name").closest("h1").before(greet);
  document.getElementById("splash").addEventListener("click", () => document.body.classList.add("entered"));

  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const canvas = document.createElement("canvas");
  canvas.className = "effects";
  canvas.setAttribute("aria-hidden", "true");
  document.body.append(canvas);
  const g = canvas.getContext("2d");
  let width = 0, height = 0;
  const resize = () => {
    const ratio = Math.min(devicePixelRatio, 1.5);
    width = innerWidth;
    height = innerHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
  };
  resize();
  addEventListener("resize", resize);

  // đốm sáng vẽ sẵn một lần cho nhẹ máy
  const glow = document.createElement("canvas");
  glow.width = glow.height = 32;
  const gg = glow.getContext("2d");
  const fade = gg.createRadialGradient(16, 16, 0, 16, 16, 16);
  fade.addColorStop(0, "rgba(255,236,190,1)");
  fade.addColorStop(0.25, "rgba(255,190,110,.65)");
  fade.addColorStop(1, "rgba(255,170,80,0)");
  gg.fillStyle = fade;
  gg.fillRect(0, 0, 32, 32);

  const random = (a, b) => a + Math.random() * (b - a);
  const flies = Array.from({ length: innerWidth < 760 ? 14 : 30 }, () => ({
    x: Math.random(), y: random(0.45, 1), size: random(5, 13), phase: random(0, 6.3), speed: random(0.15, 0.45)
  }));

  let star = null, nextStar = 4;
  const taps = [];
  addEventListener("pointerdown", (e) => {
    if (e.target.closest("a, button, input, label, dialog, .profile, .player")) return;
    const now = performance.now() / 1000;
    taps.push({ type: "paw", x: e.clientX, y: e.clientY, turn: random(-0.6, 0.6), born: now });
    for (let i = 0; i < 3; i++) taps.push({ type: "heart", x: e.clientX + random(-18, 18), y: e.clientY - 12, size: random(5, 9), sway: random(-20, 20), born: now + i * 0.12 });
    if (taps.length > 80) taps.splice(0, taps.length - 80);
  });

  function paw(x, y, turn, alpha) {
    g.save();
    g.translate(x, y);
    g.rotate(turn);
    g.fillStyle = `rgba(255,222,190,${alpha})`;
    g.beginPath();
    g.ellipse(0, 5, 10, 8.5, 0, 0, Math.PI * 2);
    for (const [px, py] of [[-12, -6], [-4.5, -12], [4.5, -12], [12, -6]]) {
      g.moveTo(px + 4, py);
      g.ellipse(px, py, 4, 5, px / 28, 0, Math.PI * 2);
    }
    g.fill();
    g.restore();
  }
  function heart(x, y, s, alpha) {
    g.fillStyle = `rgba(255,128,150,${alpha})`;
    g.beginPath();
    g.moveTo(x, y + s);
    g.bezierCurveTo(x - s * 1.6, y - s * 0.1, x - s * 0.7, y - s * 1.2, x, y - s * 0.35);
    g.bezierCurveTo(x + s * 0.7, y - s * 1.2, x + s * 1.6, y - s * 0.1, x, y + s);
    g.fill();
  }

  function frame(ms) {
    const t = ms / 1000;
    g.clearRect(0, 0, width, height);
    g.globalCompositeOperation = "lighter";
    for (const f of flies) {
      const x = f.x * width + Math.sin(t * f.speed + f.phase) * 40;
      const y = f.y * height + Math.cos(t * f.speed * 1.3 + f.phase * 2) * 26;
      g.globalAlpha = 0.25 + 0.6 * Math.max(0, Math.sin(t * f.speed * 3 + f.phase));
      g.drawImage(glow, x - f.size / 2, y - f.size / 2, f.size, f.size);
    }
    g.globalAlpha = 1;

    // sao băng thỉnh thoảng lướt qua bầu trời
    if (!star && t > nextStar) star = { x: random(0.1, 0.8) * width, y: random(0.04, 0.16) * height, dir: Math.random() < 0.5 ? -1 : 1, born: t };
    if (star) {
      const k = (t - star.born) / 0.9;
      const x = star.x + star.dir * k * width * 0.22, y = star.y + k * height * 0.1;
      const tail = g.createLinearGradient(x, y, x - star.dir * 110, y - 50 * (height / width));
      tail.addColorStop(0, `rgba(255,255,255,${0.9 * Math.sin(Math.PI * Math.min(1, k))})`);
      tail.addColorStop(1, "rgba(255,255,255,0)");
      g.strokeStyle = tail;
      g.lineWidth = 1.6;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x - star.dir * 110, y - 50 * (height / width));
      g.stroke();
      if (k >= 1) { star = null; nextStar = t + random(7, 16); }
    }
    g.globalCompositeOperation = "source-over";

    for (let i = taps.length - 1; i >= 0; i--) {
      const p = taps[i], age = t - p.born;
      if (age < 0) continue;
      if (age > 1.6) { taps.splice(i, 1); continue; }
      const alpha = 0.9 * (1 - age / 1.6);
      if (p.type === "paw") paw(p.x, p.y, p.turn, alpha);
      else heart(p.x + Math.sin(age * 3) * p.sway * 0.5, p.y - age * 60, p.size, alpha);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
