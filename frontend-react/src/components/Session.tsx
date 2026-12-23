import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, post } from "../lib/api";
import type { ListName, Me } from "../lib/types";
import { AuthModal } from "./AuthModal";
import { useToast } from "./Toast";

interface Session {
  me: Me | null;
  /** false khi chưa biết người xem có đăng nhập hay không. */
  ready: boolean;
  /** Lần trước trình duyệt này có đăng nhập (để khỏi nháy nút "Đăng nhập" trong lúc chờ). */
  maybeSignedIn: boolean;
  openAuth: (why?: string) => void;
  logout: () => Promise<void>;
  /** Đọc lại tài khoản từ máy chủ. */
  refresh: () => Promise<void>;
  /** Bật/tắt phim trong một danh sách của người xem. */
  toggle: (list: ListName, movieId: number) => Promise<boolean>;
}

const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession phải nằm trong SessionProvider");
  return session;
}

const HINT_KEY = "p3_in"; // dùng chung với bản cũ
function readHint(): boolean {
  try {
    return localStorage.getItem(HINT_KEY) === "1";
  } catch {
    return false;
  }
}
function writeHint(signedIn: boolean) {
  try {
    if (signedIn) localStorage.setItem(HINT_KEY, "1");
    else localStorage.removeItem(HINT_KEY);
  } catch {
    // Trình duyệt chặn localStorage: chỉ mất phần chống nháy
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const toast = useToast();
  const [me, setMe] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);
  const [maybeSignedIn] = useState(readHint);
  const [auth, setAuth] = useState<{ why: string } | null>(null);

  const refresh = useCallback(async () => {
    let user: Me | null = null;
    try {
      user = await api<Me>("/api/me");
    } catch {
      // Chưa đăng nhập hoặc máy chủ lỗi: coi như khách
    }
    setMe(user);
    writeHint(!!user);
    setReady(true);
  }, []);

  useEffect(() => void refresh(), [refresh]);

  // Cập nhật số thông báo chưa đọc mỗi phút. Mạng lỗi thì giữ nguyên, không coi là đã đăng xuất.
  const signedIn = !!me;
  useEffect(() => {
    if (!signedIn) return;
    const timer = setInterval(() => {
      if (!document.hidden) api<Me>("/api/me").then(setMe, () => {});
    }, 60_000);
    return () => clearInterval(timer);
  }, [signedIn]);

  const openAuth = useCallback((why = "") => setAuth({ why }), []);
  const closeAuth = useCallback(() => setAuth(null), []);

  const logout = useCallback(async () => {
    try {
      await post("/api/auth/logout");
    } catch {
      return toast("Chưa đăng xuất được, bạn thử lại nhé.");
    }
    setMe(null);
    writeHint(false);
    toast("Đã đăng xuất");
  }, [toast]);

  const toggle = useCallback(
    async (list: ListName, movieId: number) => {
      const on = !me?.[list].includes(movieId);
      await api(`/api/me/${list}/${movieId}`, { method: on ? "PUT" : "DELETE" });
      setMe((m) => m && { ...m, [list]: on ? [movieId, ...m[list].filter((id) => id !== movieId)] : m[list].filter((id) => id !== movieId) });
      return on;
    },
    [me],
  );

  const value = useMemo(
    () => ({ me, ready, maybeSignedIn, openAuth, logout, refresh, toggle }),
    [me, ready, maybeSignedIn, openAuth, logout, refresh, toggle],
  );
  return (
    <SessionContext value={value}>
      {children}
      {auth && <AuthModal why={auth.why} onClose={closeAuth} onSignedIn={refresh} />}
    </SessionContext>
  );
}
