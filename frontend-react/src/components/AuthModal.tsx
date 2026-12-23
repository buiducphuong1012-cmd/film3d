import { useState, type FormEvent } from "react";
import { post } from "../lib/api";
import type { Me } from "../lib/types";
import { Modal } from "./Modal";
import { useToast } from "./Toast";

type Mode = "login" | "register";

export function AuthModal({ why, onClose, onSignedIn }: { why: string; onClose: () => void; onSignedIn: () => Promise<void> }) {
  const toast = useToast();
  const [mode, setMode] = useState<Mode>("login");
  const [error, setError] = useState(why);
  const [busy, setBusy] = useState(false);
  const register = mode === "register";

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "");
    setBusy(true);
    setError("");
    try {
      const user = await post<Omit<Me, "unread">>(`/api/auth/${mode}`, {
        email: text("email").trim(),
        password: text("password"),
        ...(register ? { name: text("name").trim() } : {}),
      });
      await onSignedIn();
      toast(register ? `Chào ${user.name}, tài khoản đã được tạo` : `Chào ${user.name}`);
      onClose();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  const tab = (value: Mode, label: string) => (
    <button type="button" className={mode === value ? "on" : ""} onClick={() => setMode(value)}>{label}</button>
  );
  return (
    <Modal onClose={onClose}>
      <form className="mbox" onSubmit={submit}>
        <button type="button" className="ib x" aria-label="Đóng" onClick={onClose}>✕</button>
        <div className="mtabs">
          {tab("login", "Đăng nhập")}
          {tab("register", "Đăng ký")}
        </div>
        <label>Email<input name="email" type="email" required maxLength={120} autoComplete="email" autoFocus /></label>
        {register && <label>Tên hiển thị<input name="name" required maxLength={40} autoComplete="nickname" /></label>}
        <label>
          Mật khẩu
          <input name="password" type="password" required minLength={6} maxLength={128} autoComplete={register ? "new-password" : "current-password"} />
        </label>
        <p className="aerr" role="alert">{error}</p>
        <button className="btn p" disabled={busy}>{register ? "Tạo tài khoản" : "Đăng nhập"}</button>
      </form>
    </Modal>
  );
}
