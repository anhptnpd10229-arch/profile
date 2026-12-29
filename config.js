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
    { label: "Instagram", url: "https://www.instagram.com/pn.4zh" },
    { label: "Zalo",     url: "" },
    { label: "GitHub",   url: "https://github.com/anhptnpd10229-arch" },
    { label: "Spotify",  url: "https://open.spotify.com/user/31i62x5vr25chwpq5ykx3zyxpmr4" },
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
    { title: "Cảng quốc tế Nghi Sơn 3D", tag: "3D / Web", desc: "Mô hình 3D cảng VAS Port xem ngay trên trình duyệt, có bản đồ nhỏ và thông số cầu cảng.", url: "https://langchill.click/" }
  ],

  journal: [
    { title: "Bài viết đầu tiên", date: "2026", url: "", image: "" },
    { title: "Ghi chép quy trình làm việc", date: "2026", url: "", image: "" },
    { title: "Một hướng dẫn nhỏ", date: "2026", url: "", image: "" }
  ],

  // Trang web yêu thích: mỗi trang một dòng trong dấu [ ]. Chỉ cần dán link:
  //   "example.com",
  // hoặc ghi thêm tên và ghi chú:
  //   { title: "Tên trang", note: "Vì sao mình thích", url: "https://..." },
  favorites: [],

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
