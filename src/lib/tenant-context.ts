import { createContext, useContext } from "react";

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
};

export const TenantContext = createContext<TenantBundle | null>(null);

export function useTenant() {
  const ctx = useContext(TenantContext);
  if (!ctx) throw new Error("useTenant must be used inside TenantContext");
  return ctx;
}
