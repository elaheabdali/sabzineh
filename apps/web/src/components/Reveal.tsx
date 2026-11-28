"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Phase 7 scroll reveal: children fade-up the first time they enter
 * the viewport (IntersectionObserver, no animation library). Falls
 * back to visible when the observer is unavailable.
 */
export function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") {
      const raf = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(raf);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`${className ?? ""} ${visible ? "animate-fade-up" : "opacity-0"}`}
    >
      {children}
    </div>
  );
}
