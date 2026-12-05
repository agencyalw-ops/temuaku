"use client";

import { Share } from "lucide-react";
import { useState } from "react";

export function ShareButton({ title, href }) {
  const [notice, setNotice] = useState("");

  async function share() {
    const url = new URL(href, window.location.origin).href;
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setNotice("Tautan disalin.");
    } catch (error) {
      if (error.name !== "AbortError") setNotice("Tautan belum berhasil dibagikan.");
    }
  }

  return (
    <div className="share-control">
      <button type="button" className="icon-button" onClick={share} aria-label={`Bagikan ${title}`}>
        <Share size={21} strokeWidth={1.7} aria-hidden="true" />
      </button>
      <p className="share-control__notice" role="status">{notice}</p>
    </div>
  );
}
