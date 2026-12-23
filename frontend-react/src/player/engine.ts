import type Hls from "hls.js";
import { clock } from "../lib/format";
import { createRecovery } from "./recover";
import { createSaver, type SaveFn } from "./saver";

export interface Source {
  /** Mã riêng của tập, ví dụ "2-5". Đổi key là đổi tập. */
  key: string;
  url: string;
  /** Vị trí xem dở (giây), 0 là từ đầu. */
  resume: number;
  save: SaveFn;
}

interface Events {
  onEnded: () => void;
  /** Phát lại hoặc tua: bỏ khung "Tập tiếp theo" nếu đang hiện. */
  onResumed: () => void;
  onFailed: (failed: boolean) => void;
  /** Trình duyệt chặn tiếng nên đang phát tắt tiếng. */
  onSilenced: () => void;
  toast: (text: string) => void;
}

type Open = Source & { saver: ReturnType<typeof createSaver>; ready: boolean; played: boolean; duration: number };

/**
 * Điều khiển một thẻ <video>: nạp nguồn, xem tiếp, tự phát, lưu lịch sử, tự nối lại. Phần này không biết gì về React.
 * Đổi tập thì gọi open() trên cùng thẻ video, nhờ đó giữ nguyên toàn màn hình, hình trong hình, tốc độ và âm lượng.
 */
export function createEngine(v: HTMLVideoElement, events: Events) {
  const abort = new AbortController();
  const { signal } = abort;
  let ep: Open | null = null;
  let hls: Hls | null = null;

  const recovery = createRecovery(v, {
    load,
    signal,
    onRetry: () => events.toast("Đang kết nối lại video..."),
    onFailed: events.onFailed,
  });
  const on = (name: string, handler: () => void) => v.addEventListener(name, handler, { signal });
  const canSave = (x: Open | null): x is Open => !!x && x.ready && x.played && !recovery.busy();

  on("loadedmetadata", () => {
    if (!ep || ep.ready) return; // đã ready: đang nối lại video xem dở, recovery lo
    ep.ready = true;
    if (ep.resume && (!v.duration || ep.resume < v.duration - 5)) {
      v.currentTime = ep.resume;
      events.toast(`Xem tiếp từ ${clock(ep.resume)}`);
    }
    void autoplay();
  });
  on("durationchange", () => { if (ep && v.duration) ep.duration = v.duration; });
  on("play", () => { if (ep) ep.played = true; events.onResumed(); });
  on("seeking", () => { if (!v.ended) events.onResumed(); }); // hết video rồi tua lùi lại
  on("timeupdate", () => { if (canSave(ep) && !v.paused) ep.saver.tick(v.currentTime, v.duration); });
  on("pause", () => {
    const mine = ep;
    if (canSave(mine) && !v.ended) mine.saver.paused(() => (ep === mine && v.paused && !v.ended && canSave(mine) ? [v.currentTime, v.duration] : null));
  });
  on("ended", () => { ep?.saver.now(v.duration, v.duration); events.onEnded(); });
  // Rời trang: lưu lần cuối. Điện thoại có thể tắt hẳn trang chạy nền mà không báo pagehide, nên lưu luôn khi trang bị ẩn
  addEventListener("pagehide", flush, { signal });
  document.addEventListener("visibilitychange", () => { if (document.hidden) flush(); }, { signal });

  // Trình duyệt chặn tự phát có tiếng (tải lại trang, mở từ link ngoài, Safari): phát tắt tiếng kèm nút "Bật tiếng".
  // Tắt tiếng cũng không được thì chờ người xem bấm.
  async function autoplay() {
    try {
      await v.play();
    } catch (err) {
      if ((err as DOMException).name !== "NotAllowedError") return;
      v.muted = true;
      try {
        await v.play();
        events.onSilenced();
      } catch {
        v.muted = false;
        events.toast("Bấm vào video để phát");
      }
    }
  }

  function load(attempt: number) {
    if (!ep) return;
    hls?.destroy();
    hls = null;
    const { url } = ep;
    if (/\.m3u8(\?|$)/.test(url) && !v.canPlayType("application/vnd.apple.mpegurl")) return void loadHls(ep);
    // Từ lần thử thứ 2 thêm tham số để không dùng lại phản hồi hỏng trong bộ nhớ đệm
    v.src = attempt > 1 ? `${url}${url.includes("?") ? "&" : "?"}_r=${Date.now()}` : url;
  }
  async function loadHls(mine: Open) {
    try {
      const { default: HlsPlayer } = await import("hls.js"); // chỉ tải khi gặp video .m3u8
      if (ep !== mine || signal.aborted) return;
      hls?.destroy();
      hls = new HlsPlayer();
      hls.on(HlsPlayer.Events.ERROR, (_, data) => { if (data.fatal) recovery.fail(); });
      hls.loadSource(mine.url);
      hls.attachMedia(v);
    } catch {
      events.toast("Không tải được trình phát HLS.");
    }
  }

  /** Lưu ngay chỗ đang xem. */
  function flush() {
    if (ep?.ready && ep.played && !v.ended) ep.saver.now(recovery.position(), ep.duration, true);
  }

  return {
    /** Mở một tập và tự phát luôn. */
    open(source: Source) {
      flush();
      ep = { ...source, saver: createSaver(source.save), ready: false, played: false, duration: 0 };
      recovery.reset();
      v.defaultPlaybackRate = v.playbackRate; // đổi nguồn sẽ đưa tốc độ về mặc định
      load(0);
    },
    flush,
    retry: recovery.retry,
    destroy() {
      flush();
      abort.abort();
      hls?.destroy();
      v.pause();
    },
  };
}

export type Engine = ReturnType<typeof createEngine>;
