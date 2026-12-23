import { useCallback, useState } from "react";

/** Như useState nhưng nhớ trong localStorage. Các khoá p3_* dùng chung với bản cũ nên không mất lựa chọn của người xem. */
export function useStored<T>(key: string, read: (saved: string | null) => T, write: (value: T) => string) {
  const [value, setValue] = useState<T>(() => {
    try {
      return read(localStorage.getItem(key));
    } catch {
      return read(null);
    }
  });
  const set = useCallback((next: T) => {
    setValue(next);
    try {
      localStorage.setItem(key, write(next));
    } catch {
      // Trình duyệt chặn localStorage: vẫn dùng được, chỉ không nhớ cho lần sau
    }
  }, [key, write]);
  return [value, set] as const;
}

const flag = (on: boolean) => (on ? "1" : "0");
const isOn = (saved: string | null) => saved === "1";
const isNotOff = (saved: string | null) => saved !== "0";

export const SEEK_STEPS = [5, 10, 15, 30, 60];
const readStep = (saved: string | null) => (SEEK_STEPS.includes(Number(saved)) ? Number(saved) : 10);

export const useTheater = () => useStored("p3_theater", isOn, flag);
export const useAutoNext = () => useStored("p3_autonext", isNotOff, flag);
export const useSeekStep = () => useStored("p3_seek_step", readStep, String);
