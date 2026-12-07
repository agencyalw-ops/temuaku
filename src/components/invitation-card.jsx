import { MediaImage } from "@/components/media-image";
import { formatDate } from "@/lib/templates";

// Catalog cards show the template as it looks on a phone: previewImageUrl is a mobile screenshot of the demo taken by
// the backend, shown as is (top of the first screen, no added text). Drafts and templates without a screenshot use the
// approved CSS invitation art, filled by the admin thumbnail (or a draft photo) when available.
export function InvitationCard({ template, draft, collection = false, className = "" }) {
  if (template.previewImageUrl && !draft) {
    return (
      <div className={`invitation-art invitation-art--shot ${className}`}>
        <MediaImage src={template.previewImageUrl} alt="" fill sizes="(max-width: 640px) 90vw, 420px" unoptimized />
      </div>
    );
  }
  const couple = template.couple ?? [];
  const names = [draft?.partnerOne ?? couple[0], draft?.partnerTwo ?? couple[1]];
  const photo = draft?.photo || template.thumbnailUrl || "";

  return (
    <div className={`invitation-art motif-${template.motif} ${collection ? "invitation-art--collection" : ""} ${photo ? "invitation-art--photo" : ""} ${className}`}>
      {photo && <MediaImage src={photo} alt="" fill sizes="(max-width: 640px) 90vw, 420px" unoptimized />}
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
