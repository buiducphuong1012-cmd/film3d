/*
 * Tự nối lại khi video lỗi giữa chừng.
 * Link video (Hugging Face) chuyển hướng sang link CDN chỉ sống một thời gian. Dừng lâu rồi phát tiếp, trình duyệt vẫn dùng
 * link CDN cũ, bị từ chối và trình phát chết hẳn. Đặt lại src để lấy link mới rồi tua về đúng chỗ, không phải tải lại trang.
 */
const RETRY_WAIT = [0, 2000, 5000];
const STALL = 15000;

interface Options {
  /** Nạp nguồn video. attempt: 0 = lần đầu, từ 1 = lần thử lại thứ mấy. */
  load: (attempt: number) => void;
  onRetry: () => void;
  /** true: đã thử hết cách, cần người xem bấm "Thử lại". */
  onFailed: (failed: boolean) => void;
  signal: AbortSignal;
}

export function createRecovery(v: HTMLVideoElement, { load, onRetry, onFailed, signal }: Options) {
  let tries = 0;
  let want = false; // người xem đang muốn phát
  let had = false; // đã mở được video ít nhất một lần
  let broken: { at: number; seek: boolean } | null = null; // đang nối lại
  let failed = false;
  let okAt = 0;
  let wait: number | undefined;
  let stall: number | undefined;

  const setFailed = (x: boolean) => {
    if (failed !== x) onFailed((failed = x));
  };
  const on = (names: string, handler: () => void) => names.split(" ").forEach((name) => v.addEventListener(name, handler, { signal }));

  function reload() {
    setFailed(false);
    v.defaultPlaybackRate = v.playbackRate; // nạp lại nguồn sẽ đưa tốc độ về mặc định
    load(tries);
    if (want) v.play().catch(() => {});
    watch();
  }
  function fail() {
    if (signal.aborted || v.ended) return;
    clearTimeout(wait);
    clearTimeout(stall);
    // had = false: video chưa mở được lần nào, vị trí xem dở do trình phát lo
    broken ??= { at: v.currentTime, seek: had };
    okAt = broken.at;
    const delay = RETRY_WAIT[tries];
    if (delay === undefined) return setFailed(true);
    if (tries) onRetry();
    tries++;
    wait = window.setTimeout(reload, delay);
  }
  function retry() {
    tries = 1;
    want = true;
    reload();
  }
  function reset() {
    clearTimeout(wait);
    clearTimeout(stall);
    tries = 0;
    want = had = false;
    broken = null;
    setFailed(false);
  }

  on("play", () => { want = true; });
  on("pause", () => { if (!v.error && !broken) want = false; }); // Chrome tự dừng khi lỗi: không tính là người xem bấm dừng
  on("loadedmetadata", () => { had = true; if (broken?.seek) v.currentTime = broken.at; });
  on("canplay", () => { broken = null; setFailed(false); });
  // Chỉ coi là đã ổn khi xem được thêm 10 giây, để video hỏng ở một chỗ không bị nạp lại mãi
  on("timeupdate", () => { if (!broken && tries && v.currentTime > okAt + 10) tries = 0; });
  on("error", fail);
  addEventListener("online", () => { if (failed) retry(); }, { signal });

  // Kẹt mà trình duyệt không báo lỗi: đang chờ dữ liệu nhưng 15 giây liền không nhận được gì
  const stuck = () => !v.ended && !v.error && (v.seeking || (!v.paused && v.readyState < 3));
  function watch() {
    clearTimeout(stall);
    if (stuck()) stall = window.setTimeout(() => { if (stuck()) fail(); }, STALL);
  }
  on("play pause playing waiting seeking seeked canplay progress", watch);
  signal.addEventListener("abort", () => { clearTimeout(wait); clearTimeout(stall); });

  return {
    busy: () => !!broken,
    /** Vị trí người xem đang ở, kể cả lúc đang nối lại. */
    position: () => (broken?.seek ? broken.at : v.currentTime),
    fail,
    retry,
    /** Bắt đầu tập khác. */
    reset,
  };
}
