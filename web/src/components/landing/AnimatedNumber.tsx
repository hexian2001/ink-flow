import { useEffect, useState, useRef } from "react";

export function AnimatedNumber({ value, duration = 2000, suffix = "", prefix = "", className = "" }: {
  value: number; duration?: number; suffix?: string; prefix?: string; className?: string;
}) {
  const [display, setDisplay] = useState(0);
  const startedRef = useRef(false);
  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      setDisplay(Math.floor(eased * value));
      if (progress < 1) raf = requestAnimationFrame(tick);
      else setDisplay(value);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return <span className={className}>{prefix}{display.toLocaleString("zh-CN")}{suffix}</span>;
}
