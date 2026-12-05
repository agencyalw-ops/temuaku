"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";

export function HeroMotion({ children }) {
  const hero = useRef(null);
  const reducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: hero, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [0, 38]);

  return (
    <div className="wedding-hero" ref={hero}>
      <motion.div className="wedding-hero__image" style={{ y: reducedMotion ? 0 : y }}>{children}</motion.div>
    </div>
  );
}

export function Reveal({ children, className }) {
  const reducedMotion = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={false}
      whileInView={reducedMotion ? undefined : { y: [12, 0], opacity: [0.72, 1] }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.55, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}
