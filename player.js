/*
  Thanh nhạc: phát lần lượt một danh sách YouTube bằng trình phát chính thức của YouTube.
  Link khai báo ở mục "playlist" trong config.js. Đóng thanh nhạc thì nhạc cũng dừng.
  Trên điện thoại khung video được ẩn bằng CSS (scene.css). Lưu ý: điều khoản YouTube yêu cầu
  khung phát phải nhìn thấy được, nên YouTube có thể chặn cách này.
*/
(() => {
  let link;
  try { link = new URL(window.PROFILE.playlist); } catch { return; }
  const list = link.searchParams.get("list");
  const first = link.searchParams.get("v") || (link.hostname === "youtu.be" ? link.pathname.slice(1) : "");
  if (!list && !first) return;

  const icon = (path) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
  const ICONS = {
    play: "M8 5v14l11-7z",
    pause: "M7 5h4v14H7zM13 5h4v14h-4z",
    prev: "M6 5h2.4v14H6zM19 5v14l-10-7z",
    next: "M15.600 5H18v14h-2.4zM5 5l10 7-10 7z",
    sound: "M4 9v6h4l5 5V4L8 9zm12 -1.500v9a5 5 0 0 0 0-9z",
    mute: "M4 9v6h4l5 5V4L8 9zm11.500 0.500 1.400-1.400 2.100 2.100 2.100-2.100 1.400 1.400-2.100 2.100 2.100 2.100-1.400 1.400-2.100-2.100-2.100 2.100-1.400-1.400 2.100-2.100z",
    close: "M6.400 5 12 10.600 17.600 5 19 6.400 13.400 12 19 17.600 17.600 19 12 13.400 6.400 19 5 17.600 10.600 12 5 6.400z"
  };

  const root = document.createElement("section");
  root.className = "player";
  root.hidden = true;
  root.setAttribute("aria-label", "Thanh nhạc");
  root.innerHTML = `
    <div class="player-video"><div></div></div>
    <div class="player-bar">
      <div class="player-info"><strong>Đang tải nhạc…</strong><small></small></div>
      <div class="player-controls">
        <button type="button" data-act="prev" aria-label="Bài trước">${icon(ICONS.prev)}</button>
        <button type="button" data-act="play" class="player-play" aria-label="Phát hoặc dừng">${icon(ICONS.play)}</button>
        <button type="button" data-act="next" aria-label="Bài tiếp">${icon(ICONS.next)}</button>
      </div>
      <div class="player-volume">
        <button type="button" data-act="mute" aria-label="Tắt hoặc bật tiếng">${icon(ICONS.sound)}</button>
        <input type="range" min="0" max="100" aria-label="Âm lượng">
      </div>
      <button type="button" data-act="close" class="player-close" aria-label="Đóng thanh nhạc">${icon(ICONS.close)}</button>
    </div>`;
  document.body.append(root);

  const $ = (selector) => root.querySelector(selector);
  const title = $(".player-info strong"), artist = $(".player-info small"), range = $("input");
  let player = null, ready = false, errors = 0;

  let volume = 50;
  try { volume = Number(localStorage.getItem("profile-volume") ?? 50); } catch {}
  range.value = volume;
  range.style.setProperty("--fill", `${volume}%`);

  const api = new Promise((done, fail) => {
    if (window.YT?.Player) return done();
    window.onYouTubeIframeAPIReady = done;
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = fail;
    document.head.append(script);
  });

  const setPlaying = (playing) => {
    $('[data-act="play"]').innerHTML = icon(playing ? ICONS.pause : ICONS.play);
    document.getElementById("musicBtn")?.classList.toggle("off", !playing);
  };

  function create() {
    player = new YT.Player($(".player-video > div"), {
      width: 200,
      height: 200,
      videoId: first || undefined,
      playerVars: { playsinline: 1, rel: 0, ...(list ? { listType: "playlist", list } : {}) },
      events: {
        onReady: () => {
          ready = true;
          player.setVolume(volume);
          if (!root.hidden) player.playVideo();
        },
        onStateChange: ({ data }) => {
          if (root.hidden && data === YT.PlayerState.PLAYING) return player.pauseVideo();
          const info = player.getVideoData();
          if (info.title) {
            title.textContent = title.title = info.title;
            artist.textContent = info.author;
          }
          if (data === YT.PlayerState.PLAYING) {
            errors = 0;
            player.setLoop(true); // hết danh sách thì quay lại bài đầu
          }
          setPlaying(data === YT.PlayerState.PLAYING || data === YT.PlayerState.BUFFERING);
        },
        // bài không cho phát nhúng thì tự chuyển sang bài sau
        onError: () => {
          title.textContent = "Bài này không phát được, chuyển bài…";
          artist.textContent = "";
          if (++errors < 8 && list) setTimeout(() => player.nextVideo(), 800);
        }
      }
    });
  }

  function open() {
    root.hidden = false;
    document.body.classList.add("has-player");
    if (ready) player.playVideo(); // chưa sẵn sàng thì onReady sẽ phát
  }
  function close() {
    root.hidden = true;
    document.body.classList.remove("has-player");
    if (ready) player.pauseVideo();
    setPlaying(false);
  }

  const actions = {
    prev: () => ready && player.previousVideo(),
    next: () => ready && player.nextVideo(),
    play: () => ready && (player.getPlayerState() === YT.PlayerState.PLAYING ? player.pauseVideo() : player.playVideo()),
    mute: () => {
      if (!ready) return;
      const muted = player.isMuted();
      muted ? player.unMute() : player.mute();
      $('[data-act="mute"]').innerHTML = icon(muted ? ICONS.sound : ICONS.mute);
    },
    close
  };
  root.addEventListener("click", (e) => actions[e.target.closest("[data-act]")?.dataset.act]?.());
  range.oninput = () => {
    volume = Number(range.value);
    range.style.setProperty("--fill", `${volume}%`);
    try { localStorage.setItem("profile-volume", volume); } catch {}
    if (!ready) return;
    player.setVolume(volume);
    player.unMute();
    $('[data-act="mute"]').innerHTML = icon(ICONS.sound);
  };

  // nạp sẵn trình phát để khi người xem bấm vào là phát được ngay
  if (!new URLSearchParams(location.search).has("admin"))
    api.then(create, () => { title.textContent = "Không kết nối được YouTube"; });

  window.musicBar = { open, close, toggle: () => (root.hidden ? open() : close()) };
})();
