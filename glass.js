/*
  Kính lỏng kiểu iOS (phần kiểu dáng nằm ở glass.css). File này lo hai việc:
  1. Vệt sáng trên mặt kính đi theo con trỏ.
  2. Viền kính bẻ cong hình phía sau như thấu kính. Chỉ Chrome/Edge trên máy tính làm được;
     trình duyệt khác và điện thoại dùng kính mờ thường.
*/
(() => {
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;

  addEventListener("pointermove", (e) => {
    const glass = e.target.closest?.(".round, .status, .social, .links button, .world, .player-bar, .row, .chip, .action");
    if (!glass) return;
    const r = glass.getBoundingClientRect();
    glass.style.setProperty("--mx", `${e.clientX - r.left}px`);
    glass.style.setProperty("--my", `${e.clientY - r.top}px`);
  }, { passive: true });

  const chromium = navigator.userAgentData?.brands.some((b) => b.brand === "Chromium");
  if (!chromium || matchMedia("(prefers-reduced-transparency: reduce)").matches) return;

  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.style.cssText = "position:absolute;width:0;height:0";
  document.body.append(svg);

  // bản đồ khúc xạ: kênh đỏ/lục là hướng đẩy ngang/dọc, chỉ khác 0 ở dải sát viền
  function lensMap(w, h, radius, rim) {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const g = canvas.getContext("2d");
    const image = g.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const px = x + 0.5 - w / 2, py = y + 0.5 - h / 2;
        const qx = Math.abs(px) - (w / 2 - radius), qy = Math.abs(py) - (h / 2 - radius);
        const cx = Math.max(qx, 0), cy = Math.max(qy, 0), corner = Math.hypot(cx, cy);
        const depth = radius - corner - Math.min(Math.max(qx, qy), 0); // khoảng cách tới mép
        let nx = 0, ny = 0;
        if (corner > 0) { nx = cx / corner; ny = cy / corner; } else if (qx > qy) nx = 1; else ny = 1;
        const bend = Math.max(0, 1 - Math.max(0, depth) / rim) ** 2;
        const i = (y * w + x) * 4;
        image.data[i] = 128 - Math.sign(px) * nx * bend * 127;
        image.data[i + 1] = 128 - Math.sign(py) * ny * bend * 127;
        image.data[i + 2] = 128;
        image.data[i + 3] = 255;
      }
    }
    g.putImageData(image, 0, 0);
    return canvas.toDataURL();
  }

  function lens(el, id, rim, strength) {
    const filter = document.createElementNS(NS, "filter");
    filter.id = id;
    filter.setAttribute("color-interpolation-filters", "sRGB");
    for (const [k, v] of Object.entries({ filterUnits: "userSpaceOnUse", x: 0, y: 0 })) filter.setAttribute(k, v);
    const map = document.createElementNS(NS, "feImage");
    const move = document.createElementNS(NS, "feDisplacementMap");
    for (const [k, v] of Object.entries({ x: 0, y: 0, result: "map", preserveAspectRatio: "none" })) map.setAttribute(k, v);
    for (const [k, v] of Object.entries({ in: "SourceGraphic", in2: "map", scale: strength, xChannelSelector: "R", yChannelSelector: "G" })) move.setAttribute(k, v);
    filter.append(map, move);
    svg.append(filter);

    let size = "", wait = 0;
    const draw = () => {
      const w = el.offsetWidth, h = el.offsetHeight;
      if (!w || !h || size === `${w}x${h}`) return;
      size = `${w}x${h}`;
      const radius = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2);
      const round = getComputedStyle(el).borderTopLeftRadius.endsWith("%") ? Math.min(w, h) / 2 : radius;
      for (const node of [filter, map]) { node.setAttribute("width", w); node.setAttribute("height", h); }
      map.setAttribute("href", lensMap(w, h, round, rim));
      el.style.setProperty("--lens", `url(#${id})`);
    };
    new ResizeObserver(() => { clearTimeout(wait); wait = setTimeout(draw, 120); }).observe(el);
  }

  const add = (selector, rim, strength) => {
    const el = document.querySelector(selector);
    if (el) lens(el, `lens-${selector.replace(/\W/g, "")}`, rim, strength);
  };
  add("#card", 26, 60);
  add(".player-bar", 20, 44);
  add("#musicBtn", 14, 26);
  add("#peekBtn", 14, 26);
})();
