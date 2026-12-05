import Image from "next/image";
import { formatDate } from "@/lib/templates";

// Approved CSS invitation art. A template thumbnail from the catalog (or a draft photo) fills the card when available.
export function InvitationCard({ template, draft, collection = false, className = "" }) {
  const couple = template.couple ?? [];
  const names = [draft?.partnerOne ?? couple[0], draft?.partnerTwo ?? couple[1]];
  const photo = draft?.photo || template.thumbnailUrl || "";

  return (
    <div className={`invitation-art motif-${template.motif} ${collection ? "invitation-art--collection" : ""} ${photo ? "invitation-art--photo" : ""} ${className}`}>
      {photo && <Image src={photo} alt="" fill sizes="(max-width: 640px) 90vw, 420px" unoptimized />}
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
