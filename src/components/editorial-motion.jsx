"use client";

import { useEffect, useRef } from "react";

// The two editorial effects of the desktop home, without an animation library (Performance PRD v2.0 §5/§11.4: the
// library cost 51 KB of JavaScript on every visit). Same motion as before: the hero photo drifts 38 px while the hero
// scrolls out, and sections rise 12 px into place once when a quarter of them is visible. Transform and opacity only,
// one animation frame per scroll burst, nothing runs while the hero is off screen, and reduced motion turns both off.
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function HeroMotion({ children }) {
  const hero = useRef(null);
  const layer = useRef(null);

  useEffect(() => {
    const element = hero.current;
    const image = layer.current;
    if (!element || !image || reducedMotion()) return undefined;
    let frame = 0;
    let visible = false;
    const update = () => {
      frame = 0;
      const box = element.getBoundingClientRect();
      // Progress 0 when the hero's top meets the viewport top, 1 when its bottom does (offset "start start" → "end start").
      const progress = Math.min(1, Math.max(0, -box.top / box.height));
      image.style.transform = `translate3d(0, ${(progress * 38).toFixed(2)}px, 0)`;
    };
    const schedule = () => {
      if (visible && !frame) frame = requestAnimationFrame(update);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      schedule();
    });
    observer.observe(element);
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div className="wedding-hero" ref={hero}>
      <div className="wedding-hero__image" ref={layer}>{children}</div>
    </div>
  );
}

export function Reveal({ children, className }) {
  const box = useRef(null);

  useEffect(() => {
    const element = box.current;
    if (!element || reducedMotion()) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      element.dataset.revealed = "";
      observer.disconnect();
    }, { threshold: 0.25 });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return <div className={className ? `${className} reveal` : "reveal"} ref={box}>{children}</div>;
}
