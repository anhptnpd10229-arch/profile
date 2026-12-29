/*
  Bảng chỉnh sửa trang, chỉ được nạp khi địa chỉ có ?admin.
  Lưu bằng cách ghi thẳng config.js vào kho GitHub, dùng khóa (token) do chủ trang tự dán vào.
  Khóa chỉ được gửi tới api.github.com, không nằm trong mã nguồn.
*/
(() => {
  const OWNER = "anhptnpd10229-arch";
  const API = `https://api.github.com/repos/${OWNER}/profile/contents/`;
  const BRANCH = "main";
  const AUTHOR = { name: OWNER, email: `242335582+${OWNER}@users.noreply.github.com` };
  const KEY = "profile-admin-token";
  const HEADER = `/*
  Dữ liệu của trang. Cách sửa dễ nhất: mở trang, thêm ?admin vào cuối địa chỉ.
  Nếu sửa tay: giữ đúng định dạng JSON (không ghi chú, không dấu phẩy thừa) để bảng admin đọc được.
*/
`;

  // [khóa, nhãn, kiểu]
  const GENERAL = [
    ["name", "Tên hiển thị"],
    ["handle", "Biệt danh dưới tên, dạng @ten (không bắt buộc)"],
    ["cover", "Link ảnh bìa thẻ (để trống thì dùng nền màu)"],
    ["background", "Link ảnh hoặc video nền .mp4 (để trống thì dùng cảnh đồng cỏ)"],
    ["modelCats", "File mẫu 3D hai chú mèo (.glb), ví dụ models/meo.glb"],
    ["modelHouse", "File mẫu 3D ngôi nhà (.glb, để trống thì dùng nhà dựng sẵn)"],
    ["horizon", "Đường chân trời của nền, từ 0 đến 1 (để trống thì không vẽ thuyền và hải đăng)"],
    ["world", "Trang thế giới 3D (để trống thì ẩn nút)"],
    ["playlist", "Link danh sách nhạc YouTube (để trống thì không hiện thanh nhạc)"],
    ["music", "Link nhạc nền .mp3 (để trống thì không có nhạc)"],
    ["initials", "Chữ trên logo"],
    ["roles", "Vai trò (cách nhau bằng dấu phẩy)", "csv"],
    ["tagline", "Câu giới thiệu", "area"],
    ["location", "Nơi ở"],
    ["email", "Email công khai"],
    ["phone", "Điện thoại / Zalo (để trống nếu không muốn công khai)"],
    ["available", "Đang sẵn sàng nhận việc", "check"],
    ["statusText", "Chữ hiện khi sẵn sàng"],
    ["busyText", "Chữ hiện khi bận"]
  ];
  const ABOUT = [
    ["about", "Giới thiệu (mỗi dòng một đoạn)", "lines"],
    ["skills", "Kỹ năng (cách nhau bằng dấu phẩy)", "csv"]
  ];
  // [khóa, tiêu đề, các ô của một mục]
  const LISTS = [
    ["socials", "Mạng xã hội", [["label", "Tên nút"], ["url", "Link"]]],
    ["favorites", "Trang web mình thích", [["url", "Link"], ["title", "Tên trang (không bắt buộc)"], ["note", "Ghi chú"]]],
    ["works", "Dự án", [["title", "Tên dự án"], ["tag", "Loại"], ["desc", "Mô tả", "area"], ["url", "Link"], ["image", "Link ảnh bìa (mục đầu tiên hiện thành ô nổi bật)"]]],
    ["experience", "Kinh nghiệm", [["time", "Thời gian"], ["role", "Vị trí"], ["place", "Nơi làm"]]],
    ["journal", "Nhật ký", [["title", "Tiêu đề"], ["date", "Thời gian"], ["url", "Link"], ["image", "Link ảnh bìa (không bắt buộc)"]]],
    ["resources", "Tài nguyên", [["title", "Tên"], ["desc", "Mô tả"], ["url", "Link"]]],
    ["tools", "Công cụ", [["name", "Tên"], ["short", "Chữ trong ô icon (1–3 ký tự)"], ["color", "Màu chữ", "color"]]]
  ];

  const store = (kind) => { try { return window[kind]; } catch { return null; } };
  let token = store("sessionStorage")?.getItem(KEY) || store("localStorage")?.getItem(KEY) || "";
  let data, sha, newPhoto, dirty = false;

  const el = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children.filter(Boolean));
    return node;
  };
  const button = (text, onclick, className = "mini") => el("button", { type: "button", className, textContent: text, onclick });

  /* ----- khung cửa sổ ----- */
  const body = el("div", { className: "sheet-body" });
  const status = el("p", { role: "status" });
  const saveBtn = button("Lưu lên trang", () => save(), "action");
  const reloadBtn = button("Tải lại", () => { if (confirmLose()) open(); });
  const logoutBtn = button("Đăng xuất", () => logout());
  const footer = el("footer", {}, status, logoutBtn, reloadBtn, saveBtn);
  const dialog = el("dialog", { className: "admin" },
    el("header", {}, el("h2", { textContent: "Chỉnh sửa trang" }), button("Đóng", () => close())),
    body,
    footer
  );
  const opener = button("✎ Chỉnh sửa", () => dialog.showModal(), "action admin-open");
  document.body.append(dialog, opener);

  const say = (message, isError = false) => {
    status.textContent = message;
    status.classList.toggle("error", isError);
  };
  const confirmLose = () => !dirty || window.confirm("Bạn có thay đổi chưa lưu. Bỏ các thay đổi này?");
  const close = () => dialog.close();
  dialog.addEventListener("cancel", (e) => { if (dirty) e.preventDefault(); });
  window.addEventListener("beforeunload", (e) => { if (dirty) e.preventDefault(); });
  const touch = () => { dirty = true; say("Có thay đổi chưa lưu."); };

  /* ----- GitHub ----- */
  const call = async (path, options = {}) => {
    const response = await fetch(API + path, {
      ...options,
      cache: "no-store",
      headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${token}` }
    });
    if (!response.ok) throw Object.assign(new Error("github"), { status: response.status });
    return response.json();
  };
  const explain = (error) => {
    if (error.status === 401) return "Khóa sai hoặc đã hết hạn.";
    if (error.status === 403 || error.status === 404) return "Khóa chưa đủ quyền. Cần chọn đúng kho profile và quyền Contents: Read and write.";
    if (error.status === 409 || error.status === 422) return "Dữ liệu trên GitHub vừa thay đổi. Bấm Tải lại rồi sửa tiếp.";
    if (error instanceof SyntaxError) return "File config.js không đúng định dạng JSON.";
    if (error.status) return `GitHub báo lỗi ${error.status}. Thử lại sau.`;
    return "Không thực hiện được. Kiểm tra mạng rồi thử lại.";
  };
  const toBase64 = (text) => btoa(Array.from(new TextEncoder().encode(text), (b) => String.fromCharCode(b)).join(""));
  const fromBase64 = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, "")), (c) => c.charCodeAt(0)));
  const put = (path, message, content, fileSha) =>
    call(path, { method: "PUT", body: JSON.stringify({ message, content, sha: fileSha, branch: BRANCH, author: AUTHOR, committer: AUTHOR }) });

  const load = async () => {
    const file = await call(`config.js?ref=${BRANCH}`);
    const text = fromBase64(file.content);
    const start = text.indexOf("{", text.indexOf("window.PROFILE ="));
    data = JSON.parse(text.slice(start, text.lastIndexOf("}") + 1));
    sha = file.sha;
    for (const [key] of LISTS) data[key] = data[key] || [];
    data.favorites = data.favorites.map((f) => (typeof f === "string" ? { url: f } : f));
  };

  /* ----- các ô nhập ----- */
  const field = (target, [key, label, type]) => {
    const value = target[key];
    if (type === "check") {
      const box = el("input", { type: "checkbox", checked: !!value });
      box.onchange = () => { target[key] = box.checked; touch(); };
      return el("label", { className: "field check" }, box, label);
    }
    const input = type === "area" || type === "lines" ? el("textarea", { rows: 3 }) : el("input", { type: type === "color" ? "color" : "text" });
    input.value =
      type === "csv" ? (value || []).join(", ") :
      type === "lines" ? (value || []).join("\n") :
      value || (type === "color" ? "#c8f56a" : "");
    input.oninput = () => {
      const split = (by) => input.value.split(by).map((s) => s.trim()).filter(Boolean);
      target[key] = type === "csv" ? split(",") : type === "lines" ? split("\n") : input.value;
      touch();
    };
    return el("label", { className: "field" }, label, input);
  };

  const section = (title, ...children) =>
    el("details", {}, el("summary", { textContent: title }), el("div", { className: "fields" }, ...children));

  const listSection = ([key, title, fields]) => {
    const box = el("div", { className: "fields" });
    const draw = () => {
      const items = data[key];
      const move = (i, step) => { [items[i], items[i + step]] = [items[i + step], items[i]]; touch(); draw(); };
      box.replaceChildren(
        ...items.map((item, i) =>
          el("div", { className: "item" },
            ...fields.map((f) => field(item, f)),
            el("div", { className: "item-tools" },
              i > 0 && button("↑ Lên", () => move(i, -1)),
              i < items.length - 1 && button("↓ Xuống", () => move(i, 1)),
              button("Xóa", () => { items.splice(i, 1); touch(); draw(); })
            )
          )
        ),
        button("+ Thêm mục", () => { items.push({}); touch(); draw(); })
      );
    };
    draw();
    return el("details", {}, el("summary", { textContent: title }), box);
  };

  /* ----- ảnh đại diện: thu nhỏ trước khi đăng ----- */
  const shrink = async (file) => {
    const bitmap = await createImageBitmap(file);
    const k = Math.min(1, 900 / bitmap.width, 1200 / bitmap.height);
    const canvas = el("canvas", { width: Math.round(bitmap.width * k), height: Math.round(bitmap.height * k) });
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.85);
  };
  const photoSection = () => {
    const preview = el("img", { className: "preview", alt: "Ảnh đại diện" });
    const show = () => {
      const src = newPhoto || data.photo;
      preview.hidden = !src;
      if (src) preview.src = src;
    };
    const picker = el("input", { type: "file", accept: "image/*" });
    picker.onchange = async () => {
      if (!picker.files[0]) return;
      try {
        newPhoto = await shrink(picker.files[0]);
        touch();
        show();
      } catch {
        say("Không đọc được ảnh này. Hãy chọn ảnh JPG hoặc PNG.", true);
      }
    };
    const remove = button("Gỡ ảnh", () => { newPhoto = null; data.photo = ""; picker.value = ""; touch(); show(); });
    show();
    return section("Ảnh đại diện", preview, el("label", { className: "field" }, "Chọn ảnh (nên dùng ảnh dọc)", picker), remove);
  };

  /* ----- các màn hình ----- */
  const showForm = () => {
    footer.hidden = false;
    const general = section("Thông tin chung", ...GENERAL.map((f) => field(data, f)));
    general.open = true;
    body.replaceChildren(
      general,
      photoSection(),
      section("Về mình", ...ABOUT.map((f) => field(data, f))),
      ...LISTS.map(listSection)
    );
  };

  const showLogin = (message = "") => {
    footer.hidden = true;
    const input = el("input", { type: "password", autocomplete: "off", required: true, placeholder: "github_pat_..." });
    const remember = el("input", { type: "checkbox" });
    const note = el("p", { className: "error", textContent: message });
    const form = el("form", { className: "fields" },
      el("label", { className: "field" }, "Khóa GitHub của bạn", input),
      el("label", { className: "field check" }, remember, "Ghi nhớ khóa trên máy này (chỉ chọn trên máy riêng)"),
      el("button", { type: "submit", className: "action", textContent: "Vào chỉnh sửa" }),
      note
    );
    form.onsubmit = (e) => {
      e.preventDefault();
      token = input.value.trim();
      open(remember.checked);
    };
    const steps = el("ol", {},
      ...[
        "Bấm “Tạo khóa mới” bên dưới và đăng nhập GitHub.",
        "Đặt tên khóa và chọn thời hạn.",
        "Repository access: chọn “Only select repositories”, rồi chọn kho profile.",
        "Permissions → Repository permissions → Contents: chọn “Read and write”.",
        "Bấm “Generate token”, sao chép khóa và dán vào ô trên."
      ].map((text) => el("li", { textContent: text }))
    );
    body.replaceChildren(
      form,
      el("a", { className: "row", href: "https://github.com/settings/personal-access-tokens/new", target: "_blank", rel: "noopener", textContent: "Tạo khóa mới ↗" }),
      steps
    );
  };

  async function open(remember) {
    if (!token) return showLogin();
    say("Đang tải…");
    try {
      await load();
    } catch (error) {
      if (error.status === 401) forget();
      return showLogin(explain(error));
    }
    if (remember !== undefined) {
      forget();
      store(remember ? "localStorage" : "sessionStorage")?.setItem(KEY, token);
    }
    newPhoto = null;
    dirty = false;
    showForm();
    say("Đã tải dữ liệu mới nhất.");
  }

  function forget() {
    store("sessionStorage")?.removeItem(KEY);
    store("localStorage")?.removeItem(KEY);
  }
  function logout() {
    if (!confirmLose()) return;
    forget();
    token = "";
    dirty = false;
    showLogin();
  }

  async function save() {
    saveBtn.disabled = true;
    say("Đang lưu…");
    try {
      if (newPhoto) {
        const path = `assets/avatar-${Date.now()}.jpg`;
        await put(path, "Cập nhật ảnh đại diện", newPhoto.split(",")[1]);
        data.photo = path;
        newPhoto = null;
      }
      // bỏ các mục còn trống hoàn toàn
      const clean = { ...data };
      for (const [key, , fields] of LISTS) {
        clean[key] = data[key].filter((item) =>
          fields.some(([name, , type]) => type !== "color" && String(item[name] || "").trim())
        );
      }
      const text = `${HEADER}window.PROFILE = ${JSON.stringify(clean, null, 2)};\n`;
      const result = await put("config.js", "Cập nhật trang từ bảng admin", toBase64(text), sha);
      sha = result.content.sha;
      dirty = false;
      say("Đã lưu. Khoảng 1–10 phút nữa người xem thấy bản mới.");
    } catch (error) {
      say(explain(error), true);
    } finally {
      saveBtn.disabled = false;
    }
  }

  dialog.showModal();
  open();
})();
