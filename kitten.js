/*
  Mèo con trong thẻ: lướt xuống thì nhảy xuống từng thanh, lướt lên thì nhảy ngược lên.
  Có nhạc thì đi dạo trên mép thẻ hoặc ngồi lắc lư, không có nhạc thì nằm ngủ. Chạm vào thì kêu.
*/
(() => {
  const card = document.getElementById("card");
  const musicBtn = document.getElementById("musicBtn");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const cat = document.createElement("button");
  cat.type = "button";
  cat.className = "kitten sleep";
  cat.setAttribute("aria-label", "Mèo con");
  cat.innerHTML = `
    <span class="kitten-say"></span>
    <span class="kitten-zzz" aria-hidden="true"><i>z</i><i>z</i><i>z</i></span>
    <span class="kitten-notes" aria-hidden="true"><i>♪</i><i>♫</i></span>
    <svg viewBox="0 0 84 60" aria-hidden="true">
      <g class="up">
        <path class="tail" d="M20 40C6 41 4 27 12 17" fill="none" stroke="#2c272e" stroke-width="6.5" stroke-linecap="round"/>
        <g stroke="#cfc8c0" stroke-width="6" stroke-linecap="round">
          <path class="leg b" d="M29 45v10"/><path class="leg a" d="M53 45v10"/>
        </g>
        <ellipse cx="37" cy="41" rx="21" ry="12.500" fill="#f6f2ec"/>
        <path d="M25 31c9-5 22-3 22 3-5 8-17 6-22-3z" fill="#2c272e"/>
        <g stroke="#f6f2ec" stroke-width="6.500" stroke-linecap="round">
          <path class="leg a" d="M23 46v9"/><path class="leg b" d="M47 46v9"/>
        </g>
        <g class="head">
          <path d="M49 22l1-17 12 10z" fill="#2c272e" stroke="#2c272e" stroke-width="2" stroke-linejoin="round"/>
          <path d="M64 15l11-8 1 17z" fill="#f6f2ec" stroke="#f6f2ec" stroke-width="2" stroke-linejoin="round"/>
          <path d="M67 16l6-5v10z" fill="#f2a7ad"/>
          <circle cx="62" cy="28" r="14" fill="#f6f2ec"/>
          <path d="M49 23c2-8 8-10 14-9-1 8-6 12-14 11z" fill="#2c272e"/>
          <ellipse class="eye" cx="59" cy="28" rx="2.300" ry="3" fill="#2c272e"/>
          <ellipse class="eye" cx="70" cy="28" rx="2.100" ry="3" fill="#2c272e"/>
          <circle cx="59.800" cy="26.800" r=".8" fill="#fff"/><circle cx="70.800" cy="26.800" r=".8" fill="#fff"/>
          <path d="M63 32.500h3.600l-1.800 2.200z" fill="#e8838d"/>
          <path d="M64.800 34.700q-1.500 2.200-3.500 1m3.500-1q1.500 2.200 3.500 1" fill="none" stroke="#7a5a60" stroke-width="1" stroke-linecap="round"/>
          <path d="M72 32l10-2M72 34.500l9 1.500M56 33l-9-1M56 35.500l-8 2" stroke="#fff" stroke-width=".7" opacity=".8"/>
        </g>
      </g>
      <g class="down">
        <g class="breath">
          <ellipse cx="38" cy="45" rx="25" ry="13" fill="#f6f2ec"/>
          <path d="M22 37c10-7 29-4 28 2-6 9-21 8-28-2z" fill="#2c272e"/>
        </g>
        <path d="M49 40l1-12 11 7z" fill="#2c272e" stroke="#2c272e" stroke-width="2" stroke-linejoin="round"/>
        <path d="M64 35l10-6 1 13z" fill="#f6f2ec" stroke="#f6f2ec" stroke-width="2" stroke-linejoin="round"/>
        <circle cx="61" cy="46" r="12.500" fill="#f6f2ec"/>
        <path d="M49 42c2-7 8-9 13-8-1 7-6 11-13 10z" fill="#2c272e"/>
        <path d="M54 46q3 2.600 6 0M65 46q3 2.600 6 0" fill="none" stroke="#2c272e" stroke-width="1.400" stroke-linecap="round"/>
        <path d="M60.500 50h3.400l-1.700 2z" fill="#e8838d"/>
        <path d="M17 47C8 58 32 61 56 56" fill="none" stroke="#2c272e" stroke-width="6.500" stroke-linecap="round"/>
      </g>
    </svg>`;
  document.body.append(cat);
  const say = cat.querySelector(".kitten-say");

  const playing = () => !musicBtn.hidden && !musicBtn.classList.contains("off");
  let state = "sleep", last = 0, hush = 0;
  const set = (name) => {
    if (state === name) return;
    cat.classList.replace(state, name);
    state = name;
  };

  cat.addEventListener("click", () => {
    say.textContent = state === "sleep" ? "Khò… khò…" : "Meo~ ♥";
    cat.classList.remove("jump");
    void cat.offsetWidth; // chạy lại hiệu ứng nhảy
    cat.classList.add("jump", "talk");
    clearTimeout(hush);
    hush = setTimeout(() => cat.classList.remove("talk", "jump"), 1300);
  });

  // các "thanh" mèo đậu được, từ trên xuống: mép thẻ, trạng thái, dự án, từng hàng nút, chân thẻ
  function perches() {
    const list = [{ el: card, side: "walk" }];
    const add = (el, side) => { if (el && el.offsetHeight) list.push({ el, side }); };
    add(card.querySelector(".status"), "left");
    add(card.querySelector(".featured"), "right");
    add(card.querySelector(".world"), "left");
    const rows = new Map();
    for (const button of card.querySelectorAll(".links button")) rows.set(button.offsetTop, button); // nút cuối mỗi hàng
    for (const button of rows.values()) add(button, "right");
    add(card.querySelector("footer"), "center");
    return list;
  }

  let walkX = null, walkTo = 0, until = 0;
  // chỗ mèo đứng trên một thanh, tính theo toạ độ trang
  function spot({ el, side }) {
    const r = el.getBoundingClientRect();
    const w = cat.offsetWidth;
    const room = Math.max(0, r.width - 44 - w);
    if (walkX === null) walkX = room * 0.82;
    const x =
      side === "walk" ? 22 + Math.min(walkX, room) :
      side === "left" ? 6 :
      side === "right" ? r.width - w - 4 :
      (r.width - w) / 2;
    return { x: r.left + scrollX + x, y: r.top + scrollY - cat.offsetHeight + 4, room };
  }

  let index = 0, leap = null, pos = null;
  // lướt tới đâu thì mèo nhắm tới thanh tương ứng, và luôn nằm trong phần đang nhìn thấy
  function wanted(list) {
    const max = document.documentElement.scrollHeight - innerHeight;
    if (max < 60 || scrollY < 12) return 0;
    let i = Math.round(Math.min(1, scrollY / max) * (list.length - 1));
    while (i < list.length - 1 && spot(list[i]).y < scrollY) i++;
    while (i > 0 && spot(list[i]).y > scrollY + innerHeight - 130) i--;
    return i;
  }

  function frame(ms) {
    const t = ms / 1000, dt = Math.min(0.05, t - last);
    last = t;
    const list = perches();
    index = Math.min(index, list.length - 1);
    const goal = wanted(list);

    if (!leap && goal !== index && pos) {
      index += Math.sign(goal - index); // nhảy từng bậc một
      leap = { from: { ...pos }, start: t, time: calm ? 0 : Math.abs(goal - index) > 1 ? 0.2 : 0.34 };
    }

    const perch = list[index];
    cat.classList.toggle("tiny", index > 0); // trên các nút thì nhỏ lại cho đỡ che chữ
    let here = spot(perch);

    if (leap) {
      const k = leap.time ? Math.min(1, (t - leap.start) / leap.time) : 1;
      const rise = 28 + Math.min(40, Math.abs(here.y - leap.from.y) * 0.15);
      cat.style.setProperty("--dir", here.x < leap.from.x ? -1 : 1);
      set("leap");
      pos = {
        x: leap.from.x + (here.x - leap.from.x) * k,
        y: leap.from.y + (here.y - leap.from.y) * k - rise * 4 * k * (1 - k)
      };
      if (k === 1) { leap = null; until = t + 2; set(playing() ? "dance" : "sleep"); }
    } else {
      if (!playing()) set("sleep");
      else if (calm || perch.side !== "walk") set("dance");
      else if (state === "sleep" || state === "leap" || (state === "dance" && t > until)) {
        walkTo = Math.random() * here.room;
        set("walk");
      } else if (state === "walk") {
        const step = 32 * dt, gap = walkTo - walkX;
        cat.style.setProperty("--dir", gap < 0 ? -1 : 1);
        if (Math.abs(gap) <= step) {
          walkX = walkTo;
          until = t + 3 + Math.random() * 4;
          set("dance");
        } else walkX += Math.sign(gap) * step;
        here = spot(perch);
      }
      pos = { x: here.x, y: here.y };
    }
    cat.style.left = `${pos.x}px`;
    cat.style.top = `${pos.y}px`;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
