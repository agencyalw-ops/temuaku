"use client";

import { useBrowserStorage } from "./browser-storage";

const initialDrafts = [
  {
    id: "aditya-anindya", template: "ivory-vow", partnerOne: "Aditya", partnerTwo: "Anindya",
    date: "2026-12-20", time: "16:00", venue: "Taman Sore", address: "Bandung",
    guest: "Tamu Undangan", message: "Kami menantikan kehadiran dan doa restu kalian di hari bahagia kami.",
    photo: "", gallery: [], music: "", status: "active",
  },
  {
    id: "bima-sinta", template: "green-letters", partnerOne: "Bima", partnerTwo: "Sinta",
    date: "2027-01-15", time: "", venue: "", address: "",
    guest: "Tamu Undangan", message: "", photo: "", gallery: [], music: "", status: "draft",
  },
];

export function useDrafts() {
  return useBrowserStorage("temuaku:drafts", initialDrafts);
}

export function startingDraft(template) {
  return {
    template: template.slug, partnerOne: template.couple[0], partnerTwo: template.couple[1],
    date: template.date, time: "", venue: "", address: "", guest: "Tamu Undangan",
    message: "", photo: "", gallery: [], music: "", status: "draft",
  };
}
