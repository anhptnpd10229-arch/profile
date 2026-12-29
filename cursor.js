/*
  Con trỏ chuột hình đầu mèo: đầu tai trái là điểm bấm.
  Rê qua chữ, ảnh thì hé miệng; rê vào thứ bấm được thì há to; nhấn chuột thì "ngoạm".
  Chỉ bật trên máy có chuột. Trong khung video YouTube trình duyệt vẫn dùng con trỏ thường.
*/
(() => {
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;

  const INK = "#2c272e", FUR = "#fbf8f3";
  // open: 0 = ngậm miệng, 1 = há to
  const face = (open) => {
    const y = 30 + open * 5, rx = 4 + open * 4, ry = 1 + open * 6.5, eye = 24 - open * 2;
    const mouth = open
      ? `<clipPath id="m"><ellipse cx="25.500" cy="${y}" rx="${rx}" ry="${ry}"/></clipPath>
         <ellipse cx="25.500" cy="${y}" rx="${rx}" ry="${ry}" fill="#7a2036" stroke="${INK}" stroke-width="1.400"/>
         <g clip-path="url(#m)"><ellipse cx="25.500" cy="${y + ry}" rx="${rx * 0.75}" ry="${ry * 0.8}" fill="#ff8fa3"/>
         <path d="M${25.5 - rx * 0.65} ${y - ry}l1.500 ${2 + open * 2.6} 1.500-${2 + open * 2.6}zM${25.5 + rx * 0.65} ${y - ry}l-1.500 ${2 + open * 2.6}-1.500-${2 + open * 2.6}z" fill="#fff"/></g>`
      : `<path d="M25.500 30.500q-2 3-4.500 1.200m4.500-1.200q2 3 4.500 1.200" fill="none" stroke="${INK}" stroke-width="1.400" stroke-linecap="round"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">
      <g stroke="${INK}" stroke-width="1.600" stroke-linejoin="round">
        <path d="M5 3l4 20 15-10z" fill="${INK}"/><path d="M43 6l-3 18-14-11z" fill="${FUR}"/>
        <path d="M40 11.500l-1.500 8-6-5z" fill="#f6a9b3" stroke="none"/>
        <ellipse cx="25" cy="${26 + open * 3.5}" rx="17" ry="${14 + open * 3.5}" fill="${FUR}"/>
      </g>
      <path d="M9 22c1-7 8-10 16-10-2 5-8 9-16 10z" fill="${INK}"/>
      <ellipse cx="18.500" cy="${eye}" rx="2.300" ry="3" fill="${INK}"/><ellipse cx="32.500" cy="${eye}" rx="2.300" ry="3" fill="${INK}"/>
      <circle cx="19.300" cy="${eye - 1.2}" r=".9" fill="#fff"/><circle cx="33.300" cy="${eye - 1.2}" r=".9" fill="#fff"/>
      <path d="M23.700 ${28 - open * 3}h3.600l-1.800 2z" fill="#ef7f8d"/>
      ${mouth}
      <path d="M12 29l-8-1.500M12 32l-7 2M39 29l7-1.500M39 32l6 2" stroke="${INK}" stroke-width=".9" stroke-linecap="round"/>
    </svg>`;
  };
  const cursors = [0, 0.35, 0.7, 1].map((open) =>
    `url("data:image/svg+xml,${encodeURIComponent(face(open).replace(/\s+/g, " "))}") 5 3, auto`);

  const root = document.documentElement;
  root.classList.add("cat-cursor");
  let shown = -1, target = 0, timer = 0;
  const show = (level) => {
    if (level !== shown) root.style.cursor = cursors[(shown = level)];
  };
  const step = () => {
    show(shown + Math.sign(target - shown));
    timer = shown === target ? 0 : setTimeout(step, 45);
  };
  const aim = (level) => {
    target = level;
    if (!timer) step();
  };
  show(0);

  const CLICK = "button, a[href], summary, label, select, input[type=range], input[type=checkbox]";
  const CONTENT = "h1, h2, h3, p, .avatar, .status, .player, .row, .chip, .profile footer, .social";
  const levelOf = (el) => (!el.closest ? 0 : el.closest(CLICK) ? 3 : el.closest(CONTENT) ? 2 : 0);
  addEventListener("pointerover", (e) => aim(levelOf(e.target)));
  addEventListener("pointerdown", () => show(0));
  addEventListener("pointerup", (e) => aim(levelOf(e.target)));
})();
