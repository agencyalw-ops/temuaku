"use client";

import { useCallback, useState } from "react";

// Remote image that fills its positioned box, lazy by default, with a shimmer behind it while the file loads. The
// shimmer sits under the image, so a cached image simply covers it; once the image has loaded the shimmer stops
// animating. A plain <img> rather than next/image: these files are served as stored (no optimizer), and a plain
// element can take a width-described srcSet of pre-generated variants (Performance PRD v2.0 §11.2).
const fillStyle = { position: "absolute", inset: 0, width: "100%", height: "100%", color: "transparent" };

export function MediaImage({ src, srcSet, sizes, alt, onLoad, loading = "lazy", fetchPriority, style }) {
  const [loadedSrc, setLoadedSrc] = useState(null);
  const loaded = loadedSrc === src;
  // An image served from cache can finish before hydration attaches onLoad: settle it once mounted.
  const settle = useCallback((node) => {
    if (node?.complete && node.naturalWidth) setLoadedSrc(src);
  }, [src]);
  return (
    <>
      <span className="media-shimmer" data-done={loaded ? "" : undefined} aria-hidden="true" />
      {/* eslint-disable-next-line @next/next/no-img-element -- stored variants are served as is, see above. */}
      <img
        ref={settle}
        src={src}
        srcSet={srcSet || undefined}
        sizes={srcSet ? sizes : undefined}
        alt={alt}
        loading={loading}
        fetchPriority={fetchPriority}
        decoding="async"
        style={style ? { ...fillStyle, ...style } : fillStyle}
        onLoad={(event) => {
          setLoadedSrc(src);
          onLoad?.(event);
        }}
      />
    </>
  );
}
