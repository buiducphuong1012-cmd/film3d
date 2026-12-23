import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

const ToastContext = createContext<(text: string) => void>(() => {});

/** const toast = useToast(); toast("Đã lưu phim") */
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [text, setText] = useState("");
  const [shown, setShown] = useState(false);
  const timer = useRef<number>(undefined);
  const show = useCallback((message: string) => {
    setText(message);
    setShown(true);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setShown(false), 2200);
  }, []);
  return (
    <ToastContext value={show}>
      {children}
      <div id="toast" role="status" className={shown ? "show" : ""}>{text}</div>
    </ToastContext>
  );
}
