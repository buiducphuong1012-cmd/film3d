import { useCallback, useState, type FormEvent } from "react";
import { post } from "../lib/api";
import { icons } from "./icons";
import { Modal } from "./Modal";
import { useToast } from "./Toast";

/** Báo lỗi cho cả phim, hoặc cho một tập nếu có season và episode. */
export interface ReportTarget {
  movieId: number;
  season?: number;
  episode?: number;
  label: string;
}

// Mã lý do khớp với REASONS trong backend/app/reports.py
const REASONS = [
  { key: "video", label: "Video không phát" },
  { key: "wrong_episode", label: "Sai tập / sai phim" },
  { key: "subtitle", label: "Phụ đề lỗi", episodeOnly: true },
  { key: "audio", label: "Âm thanh lỗi", episodeOnly: true },
  { key: "info", label: "Sai thông tin phim", movieOnly: true },
  { key: "other", label: "Khác" },
];

export function ReportButton({ target }: { target: ReportTarget }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <button type="button" className="btn yo sm" onClick={() => setOpen(true)}>{icons.flag}Báo lỗi</button>
      {open && <ReportModal target={target} onClose={close} />}
    </>
  );
}

function ReportModal({ target, onClose }: { target: ReportTarget; onClose: () => void }) {
  const toast = useToast();
  const forEpisode = target.episode !== undefined;
  const reasons = REASONS.filter((r) => (forEpisode ? !r.movieOnly : !r.episodeOnly));
  const [reason, setReason] = useState("video");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const noteRequired = reason === "other";

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      await post("/api/reports", {
        movie_id: target.movieId,
        season: target.season ?? null,
        episode: target.episode ?? null,
        reason,
        note: String(form.get("note") ?? "").trim(),
        page_url: location.href,
        website: String(form.get("website") ?? ""),
      });
      toast("Đã gửi báo lỗi. Cảm ơn bạn!");
      onClose();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <Modal onClose={onClose}>
      <form className="mbox rpf" onSubmit={submit}>
        <button type="button" className="ib x" aria-label="Đóng" onClick={onClose}>✕</button>
        <h3>Báo lỗi</h3>
        <p className="muted">{target.label}</p>
        <div className="rr" role="radiogroup" aria-label="Loại lỗi">
          {reasons.map((r) => (
            <label key={r.key}>
              <input type="radio" name="reason" value={r.key} checked={reason === r.key} onChange={() => setReason(r.key)} />
              <span>{r.label}</span>
            </label>
          ))}
        </div>
        <label>
          Mô tả thêm <span>{noteRequired ? "(bắt buộc)" : "(không bắt buộc)"}</span>
          <textarea name="note" maxLength={500} rows={3} required={noteRequired} placeholder="Ví dụ: video dừng ở phút 12, phụ đề lệch 2 giây..." />
        </label>
        {/* Ô bẫy bot: người thật không thấy ô này */}
        <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hp" />
        <p className="aerr" role="alert">{error}</p>
        <button className="btn p" disabled={busy}>Gửi báo lỗi</button>
      </form>
    </Modal>
  );
}
