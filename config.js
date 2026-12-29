/*
  TẤT CẢ THÔNG TIN CÁ NHÂN NẰM Ở FILE NÀY.
  Sửa chữ trong dấu nháy, lưu lại rồi tải lại trang (F5).
  Mục nào để url: "" thì sẽ không bấm được.
*/
window.PROFILE = {
  /* ===== DÁN LINK VÀO GIỮA HAI DẤU NHÁY =====
     Thiếu "https://" cũng được. Ô Zalo có thể ghi thẳng số điện thoại.
     Khi đã có ít nhất một link, các nút còn trống sẽ tự ẩn.
     Link dự án, bài viết, tài nguyên: dán vào url: "" ở các mục phía dưới. */
  socials: [
    { label: "Facebook", url: "https://www.facebook.com/profile.php?id=61587346710286" },
    { label: "Zalo",     url: "" },
    { label: "GitHub",   url: "" },
    { label: "LinkedIn", url: "" },
    { label: "Behance",  url: "" },
    { label: "TikTok",   url: "" }
  ],

  /* ===== THÔNG TIN ===== */
  name: "Tên Bạn",
  initials: "TB",                       // logo góc trên trái
  roles: ["Designer", "Developer"],     // hiện ở dòng giới thiệu lớn
  tagline: "Mình thiết kế và lập trình những sản phẩm web gọn, đẹp, dễ dùng.",
  location: "Việt Nam",
  timeZone: "Asia/Ho_Chi_Minh",

  photo: "",                            // ví dụ: "assets/avatar.jpg" (ảnh dọc, tỉ lệ 3:4)

  available: true,
  statusText: "Sẵn sàng nhận việc",
  busyText: "Đang bận",

  email: "ban@example.com",
  phone: "",                            // số điện thoại / Zalo, để trống nếu không muốn công khai

  about: [
    "Đoạn giới thiệu ngắn: bạn là ai, đang làm gì, thích làm loại dự án nào.",
    "Thêm một đoạn về cách bạn làm việc hoặc điều bạn đang học."
  ],
  experience: [
    { time: "2024 – nay", role: "Vị trí hiện tại", place: "Tên công ty" },
    { time: "2021 – 2024", role: "Vị trí trước đó", place: "Tên công ty" }
  ],
  skills: ["UI/UX", "HTML/CSS", "JavaScript", "3D", "WebAR"],

  works: [
    { title: "Dự án số 1", tag: "Web app", desc: "Mô tả ngắn: giải quyết việc gì, bạn làm phần nào.", url: "" },
    { title: "Dự án số 2", tag: "Game", desc: "Mô tả ngắn về dự án.", url: "" },
    { title: "Dự án số 3", tag: "3D / AR", desc: "Mô tả ngắn về dự án.", url: "" }
  ],

  journal: [
    { title: "Bài viết đầu tiên", date: "2026", url: "", image: "" },
    { title: "Ghi chép quy trình làm việc", date: "2026", url: "", image: "" },
    { title: "Một hướng dẫn nhỏ", date: "2026", url: "", image: "" }
  ],

  resources: [
    { title: "Bộ tài nguyên UI", desc: "Mẫu giao diện, icon bạn muốn chia sẻ.", url: "" },
    { title: "Mã nguồn mẫu", desc: "Đoạn code hay dùng.", url: "" }
  ],

  // short: chữ trong ô icon, color: màu chữ
  tools: [
    { name: "Figma", short: "Fg", color: "#ff7262" },
    { name: "VS Code", short: "VS", color: "#3ea6ff" },
    { name: "Photoshop", short: "Ps", color: "#31a8ff" },
    { name: "Blender", short: "Bl", color: "#ff9a2e" },
    { name: "Git", short: "Git", color: "#ff6a4d" },
    { name: "Claude", short: "Cl", color: "#e08a63" }
  ]
};
