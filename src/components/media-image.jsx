"use client";

import Image from "next/image";
import { useState } from "react";

// next/image (lazy by default) with a shimmer behind it while the file loads. The shimmer sits under the image, so a
// cached image simply covers it; once the image has loaded the shimmer stops animating. Use inside a positioned box.
export function MediaImage({ src, alt, onLoad, ...props }) {
  const [loadedSrc, setLoadedSrc] = useState(null);
  const loaded = loadedSrc === src;
  return (
    <>
      <span className="media-shimmer" data-done={loaded ? "" : undefined} aria-hidden="true" />
      <Image
        src={src}
        alt={alt}
        {...props}
        onLoad={(event) => {
          setLoadedSrc(src);
          onLoad?.(event);
        }}
      />
    </>
  );
}
