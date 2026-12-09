import { MediaImage } from "@/components/media-image";
import { formatDate } from "@/lib/templates";

// Loading hints for the card image (Performance PRD v2.0 §11.1): "high" for the measured LCP card (eager, high fetch
// priority), "eager" for other cards visible on first paint, default lazy otherwise. `defer` keeps the image out until
// the gallery asks for it (far coverflow cards); the shimmer holds the card's place meanwhile.
const loadingHints = {
  high: { loading: "eager", fetchPriority: "high" },
  eager: { loading: "eager" },
};

// Catalog cards show the template as it looks on a phone: previewImageUrl is a mobile screenshot of the demo taken by
// the backend, shown as is (top of the first screen, no added text). Drafts and templates without a screenshot use the
// approved CSS invitation art, filled by the admin thumbnail (or a draft photo) when available.
// `sizes` is the card's rendered width, so the browser picks the 480 px variant of the preview shot for phone cards
// and the 780 px master only where the card is larger (template detail).
export function InvitationCard({
  template, draft, collection = false, className = "", priority, defer = false, sizes = "(max-width: 767px) 50vw, 320px",
}) {
  const hints = loadingHints[priority] ?? {};
  const image = (src, srcSet) => defer
    ? <span className="media-shimmer" aria-hidden="true" />
    : <MediaImage src={src} srcSet={srcSet} sizes={sizes} alt="" {...hints} />;
  if (template.previewImageUrl && !draft) {
    return (
      <div className={`invitation-art invitation-art--shot ${className}`}>
        {image(template.previewImageUrl, template.previewImageSrcSet)}
      </div>
    );
  }
  const couple = template.couple ?? [];
  const names = [draft?.partnerOne ?? couple[0], draft?.partnerTwo ?? couple[1]];
  const photo = draft?.photo || template.thumbnailUrl || "";

  return (
    <div className={`invitation-art motif-${template.motif} ${collection ? "invitation-art--collection" : ""} ${photo ? "invitation-art--photo" : ""} ${className}`}>
      {photo && image(photo)}
      <div className="invitation-art__frame" />
      {!collection && <span className="invitation-art__ornament" aria-hidden="true">✦</span>}
      <div className="invitation-art__copy">
        <span>{collection ? template.occasion : "The Wedding of"}</span>
        <strong>{collection ? template.name : `${names[0] || "Mempelai"} & ${names[1] || "Mempelai"}`}</strong>
        <span>{collection ? "Temuaku Studio" : formatDate(draft?.date ?? template.date)}</span>
      </div>
      {!collection && <span className="invitation-art__signature" aria-hidden="true">TEMUAKU STUDIO</span>}
    </div>
  );
}
