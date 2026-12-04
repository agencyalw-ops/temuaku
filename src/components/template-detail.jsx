"use client";

import Image from "next/image";
import { useState } from "react";
import { CalendarDays, Camera, LayoutTemplate } from "lucide-react";
import { DEMO_WEDDING_IMAGE } from "@/lib/demo-assets";
import { FavoriteButton } from "./favorite-button";
import { InvitationCard } from "./invitation-card";
import { formatDate } from "@/lib/templates";

const panels = [
  { id: "cover", label: "Sampul", icon: LayoutTemplate },
  { id: "event", label: "Acara", icon: CalendarDays },
  { id: "photo", label: "Foto", icon: Camera },
];

export function TemplateDetailGallery({ template }) {
  const [active, setActive] = useState("cover");
  return (
    <div className="detail-gallery">
      <div className="detail-gallery__controls" role="group" aria-label="Bagian desain undangan">
        {panels.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" onClick={() => setActive(id)} aria-pressed={active === id} aria-label={label}>
            <Icon size={19} aria-hidden="true" /><span>{label}</span>
          </button>
        ))}
      </div>
      <div className="detail-gallery__stage">
        {active === "cover" && <InvitationCard template={template} />}
        {active === "event" && (
          <div className={`invitation-art invitation-art--event motif-${template.motif}`}>
            <div className="invitation-art__frame" />
            <div className="invitation-art__copy"><CalendarDays size={24} /><strong>Hari Bahagia</strong><span>{formatDate(template.date)}</span><span>16.00 WIB · Taman Sore</span></div>
          </div>
        )}
        {active === "photo" && (
          <div className="invitation-art detail-gallery__photo">
            <Image src={DEMO_WEDDING_IMAGE.src} alt={DEMO_WEDDING_IMAGE.alt} fill unoptimized />
          </div>
        )}
        <div className="detail-gallery__favorite"><FavoriteButton template={template} /></div>
      </div>
    </div>
  );
}
