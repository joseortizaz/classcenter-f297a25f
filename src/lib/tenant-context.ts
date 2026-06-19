import { createContext, useContext } from "react";

export type LayoutSectionKey =
  | "hero"
  | "propuesta"
  | "avisos"
  | "galeria"
  | "eventos"
  | "noticias"
  | "testimonios"
  | "cta";

export const DEFAULT_SECTIONS_ORDER: LayoutSectionKey[] = [
  "hero",
  "propuesta",
  "avisos",
  "galeria",
  "eventos",
  "noticias",
  "testimonios",
  "cta",
];

export const DEFAULT_SECTIONS_VISIBLE: Record<LayoutSectionKey, boolean> = {
  hero: true,
  propuesta: true,
  avisos: true,
  galeria: true,
  eventos: true,
  noticias: true,
  testimonios: true,
  cta: true,
};

export type TenantBundle = {
  tenant: {
    id: string;
    slug: string;
    name: string;
    tagline: string | null;
    logo_url: string | null;
    hero_image_url: string | null;
    primary_color: string | null;
    accent_color: string | null;
    contact_email: string | null;
    contact_phone: string | null;
    address: string | null;
  } | null;
  news?: Array<{
    id: string;
    title: string;
    excerpt: string | null;
    body: string | null;
    image_url: string | null;
    published_at: string;
  }>;
  announcements?: Array<{
    id: string;
    title: string;
    body: string | null;
    urgency: "info" | "importante" | "urgente";
    expires_at: string | null;
    created_at: string;
  }>;
  offerings?: Array<{
    id: string;
    level: "preescolar" | "primaria" | "secundaria" | "extracurricular";
    name: string;
    description: string | null;
    age_range: string | null;
    display_order: number;
  }>;
  admissions?: {
    intro: string | null;
    process_steps: Array<{ step: number; title: string; description: string }> | null;
    costs: Array<{ concept: string; amount: string }> | null;
    requirements: string[] | null;
    contact_email: string | null;
  } | null;
  institutional?: {
    history: string | null;
    mission: string | null;
    vision: string | null;
    values_text: string | null;
    founded_year: number | null;
  } | null;
  gallery?: Array<{
    id: string;
    title: string | null;
    caption: string | null;
    image_url: string;
    sort_order: number;
  }>;
  events?: Array<{
    id: string;
    title: string;
    description: string | null;
    starts_at: string;
    ends_at: string | null;
    location: string | null;
    category: string | null;
  }>;
  testimonials?: Array<{
    id: string;
    author_name: string;
    author_role: string | null;
    quote: string;
    avatar_url: string | null;
    sort_order: number;
  }>;
  layout?: {
    sections_order: LayoutSectionKey[];
    sections_visible: Record<LayoutSectionKey, boolean>;
    hero_variant: "gradient" | "image" | "solid";
    cta_title: string | null;
    cta_body: string | null;
    cta_button_label: string | null;
    cta_button_url: string | null;
  };
};

export const TenantContext = createContext<TenantBundle | null>(null);

export function useTenant() {
  const ctx = useContext(TenantContext);
  if (!ctx) throw new Error("useTenant must be used inside TenantContext");
  return ctx;
}
