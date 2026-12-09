"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { InvitationCard } from "./invitation-card";

function CoverflowControls({ index, total, template, goTo, move }) {
  return (
    <div className="coverflow-controls">
      <div className="coverflow-controls__navigation">
        <button className="circle-button" type="button" aria-label="Template sebelumnya" onClick={() => move(-1)}>
          <ArrowLeft size={18} />
        </button>
        <input
          className="coverflow-range" type="range" min="0" max={total - 1} step="1" value={index}
          style={{ "--range-progress": `${total > 1 ? index / (total - 1) * 100 : 100}%` }}
          aria-label="Pilih slide koleksi" aria-valuetext={`${index + 1} dari ${total}: ${template.name}`}
          onChange={(event) => goTo(Number(event.target.value))}
        />
        <button className="circle-button" type="button" aria-label="Template berikutnya" onClick={() => move(1)}>
          <ArrowRight size={18} />
        </button>
      </div>
      <span className="coverflow-count" aria-hidden="true">{index + 1} / {String(total).padStart(2, "0")}</span>
      <Link className="button button--ivory" href={`/template/${template.slug}`} aria-label={`Explore ${template.name}`}>Explore</Link>
    </div>
  );
}

export function CoverflowGallery({ templates, showSample = false }) {
  const total = templates.length;
  const half = Math.floor(total / 2);
  const [slide, setSlide] = useState({ current: 0, previous: 0, near: [0] });
  const [settled, setSettled] = useState(false);
  const gesture = useRef(null);
  const lastSwipe = useRef(0);
  const active = templates[slide.current];

  function relativePosition(index, activeIndex) {
    return ((index - activeIndex + half + total) % total) - half;
  }

  function updateSlide(nextSlide) {
    setSlide((currentSlide) => {
      const next = nextSlide(currentSlide.current);
      return next === currentSlide.current ? currentSlide
        : { current: next, previous: currentSlide.current, near: [...new Set([...currentSlide.near, next])] };
    });
  }

  // Image scheduling (Performance PRD v2.0 §11.3): the active card and its two neighbours load with the page; the
  // other four wait until the page has loaded and the browser is idle, so they never compete with the LCP image.
  // Every card stays in the DOM and navigable; a far card shows its placeholder until then.
  useEffect(() => {
    let idle = 0;
    const settle = () => {
      idle = "requestIdleCallback" in window ? window.requestIdleCallback(() => setSettled(true), { timeout: 3000 }) : window.setTimeout(() => setSettled(true), 1);
    };
    if (document.readyState === "complete") settle();
    else window.addEventListener("load", settle, { once: true });
    return () => {
      window.removeEventListener("load", settle);
      if ("cancelIdleCallback" in window) window.cancelIdleCallback(idle);
      window.clearTimeout(idle);
    };
  }, []);

  function move(delta) {
    updateSlide((current) => (current + delta + total) % total);
  }

  function goTo(index) {
    updateSlide(() => index);
  }

  function handleKey(event) {
    if (event.target.matches("input") || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    move(event.key === "ArrowLeft" ? -1 : 1);
  }

  function finishSwipe(event) {
    if (!gesture.current) return;
    const touch = event.changedTouches[0];
    const horizontal = touch.clientX - gesture.current.x;
    const vertical = touch.clientY - gesture.current.y;
    gesture.current = null;
    if (Math.abs(horizontal) > 35 && Math.abs(horizontal) > Math.abs(vertical) * 1.3) {
      lastSwipe.current = Date.now();
      move(horizontal > 0 ? -1 : 1);
    }
  }

  return (
    <div className="coverflow" role="group" aria-label="Galeri template, gunakan panah kiri dan kanan untuk berpindah" onKeyDown={handleKey}>
      <div
        className="coverflow-viewport"
        onTouchStart={(event) => {
          const touch = event.touches[0];
          gesture.current = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
        }}
        onTouchEnd={finishSwipe}
        onTouchCancel={() => { gesture.current = null; }}
      >
        <div className="coverflow-stage">
          {templates.map((template, index) => {
            const position = relativePosition(index, slide.current);
            const distance = Math.abs(position);
            const wraps = Math.abs(position - relativePosition(index, slide.previous)) > half;
            const nearOnce = slide.near.some((visited) => Math.abs(relativePosition(index, visited)) <= 1);
            return (
              <button
                key={template.slug} type="button" className="coverflow-card" data-position={position}
                data-wrap={wraps ? "" : undefined} tabIndex={position === 0 ? 0 : -1}
                aria-label={template.name} aria-current={position === 0 ? "true" : undefined}
                style={{ "--position": position, "--distance": distance, zIndex: 10 - distance }}
                onClick={(event) => {
                  if (event.detail === 0 || Date.now() - lastSwipe.current > 400) goTo(index);
                }}
              >
                <InvitationCard template={template} collection={!showSample} defer={!settled && !nearOnce} sizes="(max-width: 767px) 45vw, 300px" />
              </button>
            );
          })}
        </div>
      </div>
      <CoverflowControls index={slide.current} total={total} template={active} move={move} goTo={goTo} />
      <p className="coverflow-caption" aria-live="polite" aria-atomic="true">
        <span className="sr-only">{slide.current + 1} dari {total}: </span>{active.name}
      </p>
    </div>
  );
}
