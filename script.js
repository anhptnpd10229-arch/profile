(() => {
  const P = window.PROFILE;
  const $ = (id) => document.getElementById(id);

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

  /* ----- nội dung chính ----- */
  document.title = `${P.name} — Hồ sơ cá nhân`;
  $("logo").textContent = P.initials;
  $("headline").append(
    "Xin chào,",
    el("br"),
    "mình là ",
    el("em", { textContent: P.name }),
    "\u00a0👋",
    el("br"),
    `${P.roles.join(" + ")}\u00a0✨`
  );
  $("tagline").textContent = P.tagline;
  const filled = P.socials.filter((s) => toUrl(s.url));
  $("socials").append(
    ...(filled.length ? filled : P.socials).map((s) => linkOr("span", s.url, { className: "chip", textContent: s.label }))
  );
  $("statusText").textContent = P.available ? P.statusText : P.busyText;
  $("dot").classList.toggle("busy", !P.available);

  /* ----- ảnh đại diện ----- */
  const photo = $("photo");
  const placeholder = () => {
    photo.querySelector("img")?.remove();
    photo.insertAdjacentHTML(
      "afterbegin",
      `<svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Chỗ đặt ảnh đại diện">
        <defs>
          <radialGradient id="pg" cx="65%" cy="30%" r="80%">
            <stop offset="0" stop-color="#6b7268"/><stop offset="1" stop-color="#0d0f10"/>
          </radialGradient>
          <linearGradient id="pf" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#e4f7bd"/><stop offset=".55" stop-color="#4c5446"/><stop offset="1" stop-color="#161a15"/>
          </linearGradient>
        </defs>
        <rect width="300" height="400" fill="url(#pg)"/>
        <circle cx="150" cy="165" r="62" fill="url(#pf)"/>
        <path d="M35 400c0-92 50-145 115-145s115 53 115 145Z" fill="url(#pf)"/>
      </svg>`
    );
  };
  if (P.photo) {
    const img = el("img", { src: P.photo, alt: `Ảnh của ${P.name}` });
    img.onerror = placeholder;
    photo.append(img);
  } else {
    placeholder();
  }
  photo.append(el("figcaption", { textContent: `📍 ${P.location}` }));

  /* ----- ảnh nhỏ & công cụ ----- */
  const fallbackArt = [
    "radial-gradient(circle at 30% 35%, #d9dde0, #4a4f55 35%, #101214 70%)",
    "conic-gradient(from 200deg at 60% 60%, #16181a, #c8f56a, #35402a, #16181a)",
    "linear-gradient(160deg, #f1b58a, #7a4b5c 55%, #1d1b2a)"
  ];
  $("thumbs").append(
    ...P.journal.slice(0, 3).map((post, i) => {
      const thumb = el("i");
      thumb.style.backgroundImage = post.image ? `url("${post.image}")` : fallbackArt[i];
      return thumb;
    })
  );

  /* ----- trang web yêu thích ----- */
  // Mỗi mục là một link, hoặc { title, note, url }. Không có title thì lấy tên miền.
  const favorites = P.favorites.map((item) => {
    const f = typeof item === "string" ? { url: item } : item;
    let host = "";
    try { host = new URL(toUrl(f.url)).hostname.replace(/^www\./, ""); } catch {}
    // chỉ hiện tên miền ở dòng phụ khi đã có tên riêng, tránh lặp lại
    return { ...f, host: f.title ? host : "", title: f.title || host || f.url };
  });
  const marks = favorites.length ? favorites.slice(0, 4).map((f) => f.title[0].toUpperCase()) : ["★", "♥", "✦", "↗"];
  $("favs").append(...marks.map((mark) => el("i", { textContent: mark })));

  const toolIcon = (t) => {
    const icon = el("span", { className: "tool", textContent: t.short, title: t.name });
    icon.style.color = t.color;
    return icon;
  };
  // Lặp danh sách cho đủ dài rồi nhân đôi để dải icon chạy liền mạch
  const half = P.tools.length ? Array.from({ length: Math.ceil(8 / P.tools.length) }, () => P.tools).flat() : [];
  $("track").append(...[...half, ...half].map(toolIcon));

  /* ----- đồng hồ ----- */
  const tick = () => {
    const now = new Date();
    const format = (options) => new Intl.DateTimeFormat("vi-VN", { timeZone: P.timeZone, ...options }).format(now);
    $("day").textContent = format({ weekday: "long" });
    $("time").textContent = format({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  };
  tick();
  setInterval(tick, 1000);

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

  /* ----- sáng / tối ----- */
  const root = document.documentElement;
  const themeLabel = () => {
    $("themeText").textContent = root.dataset.theme === "dark" ? "Chuyển nền sáng" : "Chuyển nền tối";
  };
  themeLabel();
  $("themeBtn").addEventListener("click", () => {
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    try { localStorage.setItem("theme", root.dataset.theme); } catch {}
    themeLabel();
  });

  /* ----- cửa sổ chi tiết ----- */
  const row = (url, small, title, desc) =>
    linkOr("div", url, { className: "row" },
      small && el("small", { textContent: small }),
      el("strong", { textContent: title }),
      desc && el("span", { textContent: desc })
    );
  const chips = (list) =>
    el("div", { className: "chips" }, ...list.map((s) => el("span", { className: "chip", textContent: s })));

  const sections = {
    works: ["Dự án", () => P.works.map((w) => row(w.url, w.tag, w.title, w.desc))],
    about: ["Về mình", () => [
      ...P.about.map((text) => el("p", { textContent: text })),
      P.experience.length > 0 && el("h3", { textContent: "Kinh nghiệm" }),
      ...P.experience.map((x) => row("", x.time, x.role, x.place)),
      P.skills.length > 0 && el("h3", { textContent: "Kỹ năng" }),
      chips(P.skills)
    ]],
    contact: ["Liên hệ", () => {
      const copyBtn = el("button", { type: "button", className: "action", textContent: "Sao chép email" });
      copyBtn.addEventListener("click", () => copy(P.email));
      return [
        row(`mailto:${P.email}`, "Email", P.email),
        P.phone && row(`tel:${P.phone.replace(/[^\d+]/g, "")}`, "Điện thoại / Zalo", P.phone),
        copyBtn,
        ...filled.map((s) => row(s.url, "", s.label))
      ];
    }],
    journal: ["Nhật ký", () => P.journal.map((j) => row(j.url, j.date, j.title))],
    favorites: ["Trang web yêu thích", () =>
      favorites.length
        ? favorites.map((f) => row(f.url, f.host, f.title, f.note))
        : [el("p", { textContent: "Danh sách đang được cập nhật." })]
    ],
    resources: ["Tài nguyên", () => P.resources.map((r) => row(r.url, "", r.title, r.desc))],
    tools: ["Công cụ", () => [chips(P.tools.map((t) => t.name))]]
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

  /* ----- bảng chỉnh sửa: chỉ nạp khi địa chỉ có ?admin ----- */
  if (new URLSearchParams(location.search).has("admin")) {
    document.body.append(el("script", { src: "admin.js" }));
  }

  /* ----- ánh sáng theo con trỏ ----- */
  document.querySelectorAll(".card").forEach((card) => {
    card.addEventListener("pointermove", (e) => {
      const box = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - box.left}px`);
      card.style.setProperty("--my", `${e.clientY - box.top}px`);
    });
  });
})();
