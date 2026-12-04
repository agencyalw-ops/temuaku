import Image from "next/image";
import { formatDate } from "@/lib/templates";

export function InvitationCard({ template, draft, collection = false, className = "" }) {
  const names = [draft?.partnerOne ?? template.couple[0], draft?.partnerTwo ?? template.couple[1]];

  return (
    <div className={`invitation-art motif-${template.motif} ${collection ? "invitation-art--collection" : ""} ${draft?.photo ? "invitation-art--photo" : ""} ${className}`}>
      {draft?.photo && <Image src={draft.photo} alt="" fill sizes="(max-width: 640px) 90vw, 420px" unoptimized />}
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
