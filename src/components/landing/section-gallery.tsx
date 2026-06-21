import { useState } from "react";
import { X } from "lucide-react";
import { useTenant } from "@/lib/tenant-context";

export function SectionGallery() {
  const { gallery = [] } = useTenant();
  const [open, setOpen] = useState<number | null>(null);
  if (gallery.length === 0) return null;

  return (
    <section className="border-b border-border/60">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="mb-8">
          <div className="text-xs uppercase tracking-[0.18em] text-accent-foreground">Galería</div>
          <h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">Vida en el colegio</h2>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {gallery.map((g, i) => (
            <button
              key={g.id}
              onClick={() => setOpen(i)}
              aria-label={g.title ? `Ver imagen: ${g.title}` : `Ver imagen ${i + 1} de la galería`}
              className="group relative aspect-square overflow-hidden rounded-lg border border-border bg-muted"
            >
              <img
                src={g.image_url}
                alt={g.title ?? ""}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              {g.title && (
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent p-2 text-left">
                  <span className="text-xs font-medium text-white">{g.title}</span>
                </div>
              )}
            </button>
          ))}
        </div>
      </div>

      {open !== null && gallery[open] && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setOpen(null)}
        >
          <button
            className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
            onClick={() => setOpen(null)}
            aria-label="Cerrar"
          >
            <X className="h-5 w-5" />
          </button>
          <figure className="max-h-full max-w-4xl" onClick={(e) => e.stopPropagation()}>
            <img src={gallery[open].image_url} alt={gallery[open].title ?? ""} className="max-h-[80vh] rounded-lg object-contain" />
            {(gallery[open].title || gallery[open].caption) && (
              <figcaption className="mt-3 text-center text-sm text-white/80">
                {gallery[open].title && <span className="font-medium text-white">{gallery[open].title}</span>}
                {gallery[open].caption && <span className="mt-1 block">{gallery[open].caption}</span>}
              </figcaption>
            )}
          </figure>
        </div>
      )}
    </section>
  );
}
