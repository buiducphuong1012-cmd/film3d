import { useCallback, useEffect, useEffectEvent, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { icons } from "../components/icons";
import { useToast } from "../components/Toast";
import { AutoNextSwitch } from "./AutoNextSwitch";
import { createEngine, type Engine, type Source } from "./engine";
import { NextPanel, type NextLink } from "./NextPanel";
import { useSeekStep } from "./prefs";
import { Settings } from "./Settings";
import { Volume } from "./Volume";

const CHROMIUM = /Chrom(e|ium)\//.test(navigator.userAgent);
const FIREFOX = /Firefox\//.test(navigator.userAgent);
// Trình duyệt khác không ẩn được nút loa gốc, còn điện thoại chỉnh bằng phím cứng: giữ âm lượng gốc
const OWN_VOLUME = CHROMIUM && matchMedia("(hover:hover) and (pointer:fine)").matches;
// Máy cảm ứng không có phím ← → nên cần nút tua trên hình
const TOUCH = matchMedia("(pointer:coarse)").matches;
const HIDE_AFTER = 5000; // các nút tự ẩn sau 5 giây
const CONTROLS_HEIGHT = 56; // thanh điều khiển của trình duyệt ở đáy video
const CONTROLS_HEIGHT_FULL = 76; // toàn màn hình: tính trọn nút phát, để bấm trúng mép nút không bị coi là bấm vào hình

interface Props {
  source: Source;
  /** Đang chờ mở tập khác, video đang chạy vẫn là tập cũ. */
  switching: boolean;
  next: NextLink | null;
  theater: boolean;
  onToggleTheater: () => void;
  autoNext: boolean;
  onToggleAutoNext: () => void;
  onPlayNext: () => void;
}

/**
 * Khung phim. Khung .pl và thẻ <video> phải giữ nguyên khi đổi tập: React mà tạo lại thì trình duyệt thoát toàn màn hình.
 * Vì vậy không đặt key theo tập cho component này.
 */
export function Player({ source, switching, next, theater, onToggleTheater, autoNext, onToggleAutoNext, onPlayNext }: Props) {
  const toast = useToast();
  const box = useRef<HTMLDivElement>(null);
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const engine = useRef<Engine>(null);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [silenced, setSilenced] = useState(false); // trình duyệt chặn tiếng, chờ người xem bấm "Bật tiếng"
  const [rate, setRate] = useState(1);
  const [settings, setSettings] = useState(false);
  const [hideOverflow, setHideOverflow] = useState(false);
  const [step, setStep] = useSeekStep();
  const [fullscreen, setFullscreen] = useState(false);
  const [flash, setFlash] = useState<{ id: number; text: string; right: boolean } | null>(null);
  const idle = useIdle();
  // Toàn màn hình và đang phát: ẩn mọi nút sau 5 giây hoặc khi bấm vào video, bấm lần nữa thì hiện lại. Dừng phim hoặc mở menu ⚙ thì không ẩn.
  const canHide = fullscreen && playing && !settings;
  const buttons = useAutoHide(canHide);
  const quiet = canHide && buttons.hidden;
  // Nút tua nằm giữa hình nên ngoài toàn màn hình cũng tự ẩn khi đang phát, chạm vào video thì hiện lại
  const seekHide = useAutoHide(TOUCH && playing && !fullscreen);
  const seekHidden = fullscreen ? quiet : seekHide.hidden;
  const showSeek = TOUCH && !!video && !seekHidden && !failed && !(ended && next) && !(silenced && !fullscreen);
  // Nút vừa bấm còn giữ con trỏ bàn phím: bỏ ra, để phím cách dừng phim chứ không bấm nút đang ẩn
  useEffect(() => {
    const active = document.activeElement;
    if (quiet && active instanceof HTMLElement && active !== video && box.current?.contains(active)) active.blur();
  }, [quiet, video]);

  const onEnded = useEffectEvent(() => { if (!switching) setEnded(true); });
  const onFailed = useEffectEvent((x: boolean) => { setFailed(x); if (x) setEnded(false); });

  useEffect(() => {
    if (!video) return;
    const created = createEngine(video, { toast, onFailed: (x) => onFailed(x), onEnded: () => onEnded(), onResumed: () => setEnded(false), onSilenced: () => setSilenced(true) });
    engine.current = created;
    const stop = new AbortController();
    const on = (names: string, handler: () => void) => names.split(" ").forEach((n) => video.addEventListener(n, handler, { signal: stop.signal }));
    on("play pause ended", () => setPlaying(!video.paused && !video.ended));
    on("volumechange", () => { if (!video.muted) setSilenced(false); });
    on("ratechange", () => setRate(video.playbackRate)); // kể cả khi trình duyệt, tiện ích đổi tốc độ
    // Trình duyệt hiện nút ⋮ khi video dùng được hình trong hình: CSS .noov đẩy nút đó ra ngoài khung.
    // Không dùng disablePictureInPicture vì sẽ khoá luôn hình trong hình của chính trình duyệt.
    if (CHROMIUM && document.pictureInPictureEnabled) on("loadedmetadata", () => setHideOverflow(video.videoWidth > 0));
    return () => {
      stop.abort();
      created.destroy();
      engine.current = null;
    };
  }, [video, toast]);

  // Mở tập và tự phát. Chạy sau effect tạo engine ở trên, và chỉ chạy lại khi đổi tập.
  const open = useEffectEvent(() => {
    setEnded(false);
    setSettings(false);
    engine.current?.open(source);
  });
  useEffect(() => { if (video) open(); }, [video, source.key]);
  // Vừa chọn tập khác: lưu chỗ đang xem và bỏ khung "Tập tiếp theo" ngay, không chờ tập mới
  useEffect(() => {
    if (!switching) return;
    setEnded(false);
    engine.current?.flush();
  }, [switching]);

  useEffect(() => {
    const onChange = () => {
      const on = !!document.fullscreenElement;
      setFullscreen(on);
      if (!on) try { screen.orientation?.unlock?.(); } catch { /* máy không cho đổi hướng */ }
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const togglePlay = useCallback(() => {
    if (!video) return;
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  }, [video]);

  function toggleTheater() {
    onToggleTheater();
    if (!theater) requestAnimationFrame(() => box.current?.scrollIntoView({ block: "nearest" }));
  }
  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) return await document.exitFullscreen();
      const phone = video as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
      if (box.current?.requestFullscreen) {
        await box.current.requestFullscreen();
        if (video) lockLandscape(video);
      } else if (phone?.webkitEnterFullscreen) phone.webkitEnterFullscreen(); // iPhone: toàn màn hình gốc của Safari
      else throw new Error("unsupported");
    } catch {
      toast("Trình duyệt không cho phép toàn màn hình ở đây.");
    }
  }
  function seek(direction: 1 | -1) {
    if (!video) return;
    video.currentTime = Math.max(0, Math.min(video.duration || Infinity, video.currentTime + direction * step));
    setFlash({ id: Date.now(), text: `${direction < 0 ? "−" : "+"}${step} giây`, right: direction > 0 });
  }
  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(null), 800);
    return () => clearTimeout(timer);
  }, [flash]);

  // Phím tắt giống YouTube: ← → tua, T chế độ rạp, F toàn màn hình
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || (e.target as Element).closest?.("input,textarea,select,[contenteditable]")) return;
    const key = e.key.toLowerCase();
    if (key === "tab") return buttons.show(); // đi bằng bàn phím thì phải thấy nút đang chọn
    if (key === "arrowleft") seek(-1);
    else if (key === "arrowright") seek(1);
    else if (key === "t" && !fullscreen) toggleTheater();
    else if (key === "f") void toggleFullscreen();
    else if (key === " " && fullscreen && (e.target === document.body || (e.target === video && !video?.controls))) togglePlay();
    else return;
    e.preventDefault();
  });
  useEffect(() => {
    const listener = (e: KeyboardEvent) => onKey(e);
    addEventListener("keydown", listener);
    return () => removeEventListener("keydown", listener);
  }, []);

  /* Bấm vào hình: phát/dừng (chờ 200ms xem có phải bấm đúp). Bấm đúp: toàn màn hình.
     Toàn màn hình và đang phát thì bấm vào hình là ẩn nút, phim vẫn chạy; dừng bằng nút phát hoặc phím cách.
     Có trình duyệt tự phát/dừng khi bấm vào video: ghi trạng thái lúc nhấn chuột để không đảo 2 lần. */
  const pausedBefore = useRef(true);
  const clickTimer = useRef<number>(undefined);
  const onPicture = (e: MouseEvent) =>
    !!video && !(e.target as Element).closest(".vm,.vol,.nxo,.vset,.unm,.skb") && e.clientY <= video.getBoundingClientRect().bottom - (fullscreen ? CONTROLS_HEIGHT_FULL : CONTROLS_HEIGHT);
  function click(e: MouseEvent) {
    if (!onPicture(e)) return;
    if (fullscreen && settings) return; // menu ⚙ đang mở: lần bấm này chỉ để đóng menu
    if (canHide && touching.current) return; // đã xử lý ở release
    tapPicture(canHide ? buttons.hide : togglePlay);
  }
  /** Chờ 200ms rồi mới làm. Trạng thái phát đã đổi nghĩa là trình duyệt đã tự phát/dừng vì cú bấm này. */
  function tapPicture(action: () => void) {
    clearTimeout(clickTimer.current);
    clickTimer.current = window.setTimeout(() => { if (video?.paused === pausedBefore.current) action(); }, 200);
  }
  /* Các nút đang ẩn: lần bấm này chỉ để hiện nút, không dừng phim và không bấm trúng nút vừa hiện ra.
     Bắt lúc nhấn xuống vì trên màn hình cảm ứng, thanh điều khiển của trình duyệt nuốt mất sự kiện click. */
  const onlyShow = useRef(false);
  const touching = useRef(false);
  const seekWasHidden = useRef(false); // cú chạm làm hiện nút tua thì không được tính là bấm nút đó
  function press(e: PointerEvent) {
    pausedBefore.current = !!video?.paused;
    touching.current = e.pointerType === "touch";
    onlyShow.current = quiet && !(e.target as Element).closest(".unm"); // nút "Bật tiếng" luôn hiện nên bấm là chạy
    if (quiet) buttons.show();
    else buttons.extend();
    seekWasHidden.current = seekHidden;
    seekHide.show();
  }
  /** Nhấc ngón tay: ẩn nút. Không chờ click được, lý do như trên. */
  function release(e: PointerEvent) {
    if (touching.current && canHide && !onlyShow.current && onPicture(e)) tapPicture(buttons.hide);
  }
  function skipClick(e: MouseEvent) {
    if (!onlyShow.current) return;
    onlyShow.current = false;
    e.stopPropagation();
    e.preventDefault();
  }
  function doubleClick(e: MouseEvent) {
    if (!onPicture(e)) return;
    clearTimeout(clickTimer.current);
    void toggleFullscreen();
  }

  const theaterTitle = `${theater ? "Thoát chế độ rạp" : "Chế độ rạp"} (t)`;
  const fullscreenTitle = `${fullscreen ? "Thoát toàn màn hình" : "Toàn màn hình"} (f)`;
  const classes = ["pl", playing && "playing", hideOverflow && "noov", OWN_VOLUME && "vv", idle.on && "idle", quiet && "quiet", fullscreen && !quiet && "awake"].filter(Boolean).join(" ");
  return (
    <div
      ref={box} className={classes} onClickCapture={skipClick} onClick={click} onDoubleClick={doubleClick}
      onPointerMove={() => { if (OWN_VOLUME) idle.wake(); if (!quiet) buttons.extend(); }}
      onPointerDownCapture={press} onPointerUp={release}
    >
      <video
        ref={setVideo} controls={CHROMIUM || !quiet} playsInline controlsList="nofullscreen nodownload noplaybackrate"
        style={{ width: "100%", height: "100%", background: "#000" }}
      />
      {/* Firefox không báo cho trang biết khi bấm vào video đang có thanh điều khiển: đặt lớp trong suốt để nhận cú bấm */}
      {FIREFOX && fullscreen && playing && !quiet && <div style={{ position: "absolute", inset: `0 0 ${CONTROLS_HEIGHT_FULL}px` }} />}
      <div className="vm">
        {next && <AutoNextSwitch on={autoNext} onToggle={onToggleAutoNext} />}
        <button type="button" data-vset title="Cài đặt" aria-label="Cài đặt" aria-expanded={settings} onClick={() => setSettings(!settings)}>{icons.gear}</button>
        <button type="button" title={theaterTitle} aria-label={theaterTitle} onClick={toggleTheater}>{theater ? icons.theaterOff : icons.theater}</button>
        <button type="button" title={fullscreenTitle} aria-label={fullscreenTitle} onClick={toggleFullscreen}>{fullscreen ? icons.shrink : icons.expand}</button>
      </div>
      {silenced && video && !failed && <button type="button" className="unm" onClick={() => { video.muted = false; }}>{icons.muted}Bật tiếng</button>}
      {OWN_VOLUME && video && <Volume video={video} />}
      {settings && video && <Settings video={video} rate={rate} step={step} downloadUrl={source.url} onStep={setStep} onClose={() => setSettings(false)} />}
      {showSeek && ([-1, 1] as const).map((direction) => {
        const label = `${direction < 0 ? "Tua lùi" : "Tua tới"} ${step} giây`;
        return (
          <button key={direction} type="button" className={`skb ${direction < 0 ? "bk" : "fw"}`} title={label} aria-label={label} onClick={() => { if (!seekWasHidden.current) seek(direction); }}>
            {direction < 0 ? icons.back10 : icons.fwd10}<span>{step}</span>
          </button>
        );
      })}
      {flash && <div key={flash.id} className="flash" style={{ left: `${TOUCH ? (flash.right ? 66 : 34) : flash.right ? 75 : 25}%` }}>{flash.text}</div>}
      {ended && next && (
        <NextPanel
          next={next} auto={autoNext} onToggleAuto={onToggleAutoNext} onClose={() => setEnded(false)}
          onPlay={() => setEnded(false)}
          onTimeout={() => { setEnded(false); onPlayNext(); }}
        />
      )}
      {failed && (
        <div className="nxo" role="alert">
          <b>Không tải được video</b>
          <div className="cd">Kiểm tra kết nối mạng rồi thử lại.</div>
          <div className="nb"><button type="button" className="btn p sm" onClick={() => engine.current?.retry()}>Thử lại</button></div>
        </div>
      )}
    </div>
  );
}

/** Chuột đứng yên 3 giây: ẩn nút âm lượng cùng lúc với thanh điều khiển của trình duyệt. */
function useIdle() {
  const [on, setOn] = useState(false);
  const timer = useRef<number>(undefined);
  const wake = useCallback(() => {
    setOn(false);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOn(true), 3000);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  return { on, wake };
}

/** Đếm giờ ẩn nút. active: được phép ẩn; mỗi lần chuyển sang true thì đếm lại từ đầu. */
function useAutoHide(active: boolean) {
  const [hidden, setHidden] = useState(false);
  const timer = useRef<number>(undefined);
  const extend = useCallback(() => {
    clearTimeout(timer.current);
    if (active) timer.current = window.setTimeout(() => setHidden(true), HIDE_AFTER);
  }, [active]);
  const show = useCallback(() => {
    setHidden(false);
    extend();
  }, [extend]);
  const hide = useCallback(() => {
    clearTimeout(timer.current);
    setHidden(true);
  }, []);
  useEffect(() => {
    show();
    return () => clearTimeout(timer.current);
  }, [show]);
  return { hidden, show, hide, extend };
}

/** Điện thoại/máy tính bảng: vào toàn màn hình thì xoay ngang. Video quay dọc giữ nguyên. */
function lockLandscape(v: HTMLVideoElement) {
  const orientation = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
  if (!matchMedia("(pointer: coarse)").matches || !orientation?.lock || v.videoHeight > v.videoWidth) return;
  orientation.lock("landscape").catch(() => {});
}
