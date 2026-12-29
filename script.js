(() => {
  const P = window.PROFILE;
  const $ = (id) => document.getElementById(id);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isAdmin = new URLSearchParams(location.search).has("admin");

  // Tạo phần tử (dùng textContent nên chữ trong config luôn hiển thị an toàn)
  const el = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children.filter(Boolean));
    return node;
  };
  // Link dán thiếu "https://" vẫn chạy; số điện thoại được đổi thành link Zalo
  const toUrl = (raw = "") => {
    const url = raw.trim();
    const digits = url.replace(/[\s.]/g, "");
    if (/^0\d{8,10}$/.test(digits)) return `https://zalo.me/${digits}`;
    if (/^[\w-]+(\.[\w-]+)*\.(com|vn|net|org|me|io|dev|app|co|ee)([/?#]|$)/i.test(url)) return `https://${url}`;
    return url;
  };
  const linkOr = (tag, raw, props, ...children) => {
    const url = toUrl(raw);
    return url
      ? el("a", { ...props, href: url, target: "_blank", rel: "noopener" }, ...children)
      : el(tag, props, ...children);
  };

  /* ----- thông tin chính ----- */
  document.title = `${P.name} — Hồ sơ cá nhân`;
  $("name").textContent = P.name;
  $("handle").textContent = P.handle ? `@${P.handle.replace(/^@/, "")}` : "";
  $("tagline").textContent = P.tagline;
  $("location").textContent = `📍 ${P.location}`;
  $("statusText").textContent = P.available ? P.statusText : P.busyText;
  $("dot").classList.toggle("busy", !P.available);

  // Gõ lần lượt từng vai trò
  const role = $("role");
  if (P.roles.length < 2 || calm) {
    role.textContent = P.roles.join(" + ");
  } else {
    let index = 0, length = 0, step = 1;
    const type = () => {
      const word = P.roles[index];
      length += step;
      role.textContent = word.slice(0, length);
      let wait = step > 0 ? 90 : 45;
      if (length >= word.length) { step = -1; wait = 1600; }
      else if (length <= 0) { step = 1; index = (index + 1) % P.roles.length; wait = 250; }
      setTimeout(type, wait);
    };
    type();
  }

  /* ----- ảnh đại diện, ảnh bìa, nền ----- */
  const avatar = $("avatar");
  avatar.textContent = P.initials;
  if (P.photo) {
    const img = el("img", { src: P.photo, alt: `Ảnh của ${P.name}` });
    img.onerror = () => img.remove();
    avatar.append(img);
  }
  const top = P.works[0];
  const cover = P.cover;
  if (cover) $("cover").style.backgroundImage = `url("${cover}")`;

  if (P.background) {
    // có ảnh/video riêng thì ảnh nền phủ lên cảnh 3D
    const media = /\.(mp4|webm)(\?|$)/i.test(P.background)
      ? el("video", { src: P.background, autoplay: true, muted: true, loop: true, playsInline: true })
      : el("img", { src: P.background, alt: "" });
    media.onerror = () => { media.remove(); $("scene").classList.remove("custom"); };
    $("scene").classList.add("custom");
    $("scene").append(media);
  }

  /* ----- mạng xã hội ----- */
  const icons = {
    facebook: ["#1877f2", '<path d="M14 21v-7h3l.5-3.5H14V8.6c0-1 .4-1.8 2-1.8h1.6V3.7c-.6-.1-1.500-.2-2.5-.2-2.700 0-4.3 1.6-4.3 4.500v2.500H8V14h2.800v7"/>'],
    instagram: ["#e1306c", '<rect x="3.500" y="3.500" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.200 6.800h.01"/>'],
    github: ["#6e5494", '<path d="m9 7-6 5 6 5M15 7l6 5-6 5"/>'],
    spotify: ["#1db954", '<circle cx="12" cy="12" r="9"/><path d="M7 9.500c3.500-1 7-.6 10 1M7.500 12.800c2.800-.7 5.600-.4 8 1M8 15.800c2.100-.5 4.200-.3 6 .8"/>'],
    tiktok: ["#fe2c55", '<path d="M13.500 3.500v12a4 4 0 1 1-4-4M13.500 3.500c.4 3 2.500 5 5.500 5.300"/>']
  };
  const texts = { zalo: ["#0068ff", "Zalo"], linkedin: ["#0a66c2", "in"], behance: ["#1769ff", "Bē"] };

  const filled = P.socials.filter((s) => toUrl(s.url));
  $("socials").append(
    ...(filled.length ? filled : P.socials).map((s) => {
      const key = (s.label || "").trim().toLowerCase();
      const [color, shape] = icons[key] || texts[key] || ["#9b7bff", (s.label || "?").slice(0, 2)];
      const node = linkOr("span", s.url, { className: "social", title: s.label });
      node.setAttribute("aria-label", s.label);
      node.style.setProperty("--c", color);
      if (icons[key]) node.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${shape}</svg>`;
      else node.textContent = shape;
      return node;
    })
  );

  /* ----- dự án nổi bật: mục đầu tiên trong danh sách ----- */
  if (top) {
    const box = $("featured");
    const art = el("i");
    if (top.image) art.style.backgroundImage = `url("${top.image}")`;
    box.append(art, el("small", { textContent: "Dự án nổi bật" }), el("strong", { textContent: top.title }));
    if (toUrl(top.url)) box.href = toUrl(top.url);
    box.hidden = false;
  }

  /* ----- trang thế giới 3D (thư mục the-gioi) ----- */
  if (/^(https?:\/\/|[\w-]+\/)/.test(P.world || "")) {
    $("world").href = P.world;
    $("world").hidden = false;
  }

  /* ----- đồng hồ ----- */
  const tick = () => {
    $("time").textContent = new Intl.DateTimeFormat("vi-VN", {
      timeZone: P.timeZone, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    }).format(new Date());
  };
  tick();
  setInterval(tick, 1000);

  /* ----- âm thanh: nhạc của bạn, hoặc tiếng chim hót tạo bằng máy ----- */
  const birdsong = () => {
    let audio, timer;
    const chirp = () => {
      const start = audio.currentTime;
      const base = 2200 + Math.random() * 1600;
      const notes = 2 + Math.floor(Math.random() * 4);
      for (let i = 0; i < notes; i++) {
        const at = start + i * 0.13;
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        osc.frequency.setValueAtTime(base, at);
        osc.frequency.exponentialRampToValueAtTime(base * (1.15 + Math.random() * 0.4), at + 0.07);
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(0.05, at + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.1);
        osc.connect(gain).connect(audio.destination);
        osc.start(at);
        osc.stop(at + 0.11);
      }
      timer = setTimeout(chirp, 900 + Math.random() * 3200);
    };
    return {
      async play() {
        audio = audio || new AudioContext();
        await audio.resume();
        clearTimeout(timer);
        chirp();
      },
      pause() { clearTimeout(timer); }
    };
  };

  const sound = P.music ? Object.assign(new Audio(P.music), { loop: true, volume: 0.5 }) : birdsong();
  const musicBtn = $("musicBtn");
  let playing = false;
  const setSound = async (on) => {
    playing = on;
    musicBtn.classList.toggle("off", !on);
    try {
      if (on) await sound.play();
      else sound.pause();
    } catch {
      playing = false;
      musicBtn.classList.add("off");
    }
  };
  musicBtn.hidden = false;
  musicBtn.classList.add("off");
  // có danh sách nhạc (player.js) thì nút ♪ mở hoặc đóng thanh nhạc
  musicBtn.onclick = () => (window.musicBar ? window.musicBar.toggle() : setSound(!playing));

  /* ----- màn chào & nút ngắm cảnh ----- */
  const splash = $("splash");
  splash.onclick = () => {
    splash.classList.add("gone");
    if (window.musicBar) window.musicBar.open();
    else setSound(true);
  };
  if (isAdmin) splash.hidden = true;
  else splash.focus();
  $("peekBtn").onclick = () => document.body.classList.toggle("viewing");

  /* ----- thông báo & sao chép ----- */
  let toastTimer;
  const toast = (message) => {
    const box = $("toast");
    // Cửa sổ <dialog> nằm ở lớp trên cùng, nên thông báo phải nằm trong nó mới thấy được
    ($("sheet").open ? $("sheet") : document.body).append(box);
    box.textContent = message;
    box.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => box.classList.remove("show"), 2000);
  };
  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      toast("Đã sao chép ✓");
    } catch {
      toast(text);
    }
  };
  $("copyMail").addEventListener("click", () => copy(P.email));

  /* ----- cửa sổ chi tiết ----- */
  const row = (url, small, title, desc) =>
    linkOr("div", url, { className: "row" },
      small && el("small", { textContent: small }),
      el("strong", { textContent: title }),
      desc && el("span", { textContent: desc })
    );
  const chips = (list) =>
    el("div", { className: "chips" }, ...list.map((s) => el("span", { className: "chip", textContent: s })));
  const empty = () => [el("p", { textContent: "Danh sách đang được cập nhật." })];
  const listOr = (list, build) => (list.length ? list.map(build) : empty());

  // Mỗi trang yêu thích là một link, hoặc { title, note, url }. Không có title thì lấy tên miền.
  const favorites = P.favorites.map((item) => {
    const f = typeof item === "string" ? { url: item } : item;
    let host = "";
    try { host = new URL(toUrl(f.url)).hostname.replace(/^www\./, ""); } catch {}
    return { ...f, host: f.title ? host : "", title: f.title || host || f.url };
  });

  const sections = {
    works: ["Dự án", () => listOr(P.works, (w) => row(w.url, w.tag, w.title, w.desc))],
    about: ["Về mình", () => [
      ...P.about.map((text) => el("p", { textContent: text })),
      P.experience.length > 0 && el("h3", { textContent: "Kinh nghiệm" }),
      ...P.experience.map((x) => row("", x.time, x.role, x.place)),
      P.skills.length > 0 && el("h3", { textContent: "Kỹ năng" }),
      chips(P.skills),
      P.tools.length > 0 && el("h3", { textContent: "Công cụ" }),
      chips(P.tools.map((t) => t.name))
    ]],
    favorites: ["Trang web mình thích", () => listOr(favorites, (f) => row(f.url, f.host, f.title, f.note))],
    journal: ["Nhật ký", () => listOr(P.journal, (j) => row(j.url, j.date, j.title))],
    resources: ["Tài nguyên", () => listOr(P.resources, (r) => row(r.url, "", r.title, r.desc))],
    contact: ["Liên hệ", () => {
      const copyBtn = el("button", { type: "button", className: "action", textContent: "Sao chép email" });
      copyBtn.addEventListener("click", () => copy(P.email));
      return [
        row(`mailto:${P.email}`, "Email", P.email),
        P.phone && row(`tel:${P.phone.replace(/[^\d+]/g, "")}`, "Điện thoại / Zalo", P.phone),
        copyBtn,
        ...filled.map((s) => row(s.url, "", s.label))
      ];
    }]
  };

  const sheet = $("sheet");
  document.querySelectorAll("[data-open]").forEach((button) => {
    button.addEventListener("click", () => {
      const [title, build] = sections[button.dataset.open];
      $("sheetTitle").textContent = title;
      $("sheetBody").replaceChildren(...build().filter(Boolean));
      sheet.showModal();
      $("sheetBody").scrollTop = 0;
    });
  });
  $("closeSheet").addEventListener("click", () => sheet.close());
  sheet.addEventListener("click", (e) => { if (e.target === sheet) sheet.close(); });

  /* ----- thẻ nghiêng theo con trỏ ----- */
  const card = $("card");
  if (!calm && matchMedia("(pointer: fine)").matches) {
    card.addEventListener("pointermove", (e) => {
      const box = card.getBoundingClientRect();
      card.style.setProperty("--ry", `${((e.clientX - box.left) / box.width - 0.5) * 6}deg`);
      card.style.setProperty("--rx", `${(0.5 - (e.clientY - box.top) / box.height) * 4}deg`);
    });
    card.addEventListener("pointerleave", () => {
      card.style.removeProperty("--rx");
      card.style.removeProperty("--ry");
    });
  }

  /* ----- bảng chỉnh sửa: chỉ nạp khi địa chỉ có ?admin ----- */
  if (isAdmin) document.body.append(el("script", { src: "admin.js" }));
})();
