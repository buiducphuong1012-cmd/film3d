/* Nhịp lưu lịch sử xem (PUT /api/me/history). Muốn gọi thưa hay dày hơn thì đổi SAVE_EVERY. */
const SAVE_EVERY = 5 * 60 * 1000; // đang phát: 5 phút một lần, tua không tính thêm
const PAUSE_WAIT = 2 * 1000; // tạm dừng: chờ 2 giây, vì kéo thanh thời gian cũng làm video dừng một thoáng
const PAUSE_GAP = 10 * 1000; // bấm dừng/phát liên tục: các lần lưu do tạm dừng cách nhau ít nhất 10 giây

export type SaveFn = (position: number, duration: number, keepalive?: boolean) => void;

export function createSaver(send: SaveFn) {
  let sentAt = 0;
  let sent = -1;
  let wait: number | undefined;

  /** Lưu ngay: đổi tập, hết video, rời trang. */
  function now(position: number, duration: number, keepalive?: boolean) {
    clearTimeout(wait);
    if (Math.round(position) === sent) return; // chỗ này vừa lưu rồi
    sent = Math.round(position);
    sentAt = Date.now();
    send(position, duration, keepalive);
  }
  return {
    now,
    /** Gọi thoải mái khi đang phát, tự giãn nhịp. */
    tick(position: number, duration: number) {
      sentAt ||= Date.now();
      if (Date.now() - sentAt >= SAVE_EVERY) now(position, duration);
    },
    /** Tạm dừng: at() cho vị trí lúc sắp lưu, null là thôi không lưu nữa. */
    paused(at: () => [number, number] | null) {
      clearTimeout(wait);
      const gap = sent < 0 ? 0 : sentAt + PAUSE_GAP - Date.now();
      wait = window.setTimeout(() => {
        const spot = at();
        if (spot) now(...spot);
      }, Math.max(PAUSE_WAIT, gap));
    },
  };
}
