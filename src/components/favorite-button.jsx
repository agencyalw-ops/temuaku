"use client";

import { Heart } from "lucide-react";
import { useState } from "react";
import { useBrowserStorage } from "@/lib/browser-storage";

const emptyFavorites = [];

export function useFavorites() {
  return useBrowserStorage("temuaku:favorites", emptyFavorites);
}

export function FavoriteButton({ template }) {
  const [favorites, update] = useFavorites();
  const [error, setError] = useState(false);
  const active = favorites.includes(template.slug);

  return (
    <>
      <button
        type="button" className="favorite-button" aria-label={`Favorit ${template.name}`} aria-pressed={active}
        onClick={() => setError(!update((current) => current.includes(template.slug)
          ? current.filter((slug) => slug !== template.slug)
          : [...current, template.slug]))}
      >
        <Heart size={18} fill={active ? "currentColor" : "none"} />
      </button>
      {error && <span className="favorite-error" role="status">Favorit gagal disimpan di browser.</span>}
    </>
  );
}
