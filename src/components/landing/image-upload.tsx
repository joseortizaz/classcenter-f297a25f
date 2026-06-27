import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { uploadLandingImage } from "@/lib/landing.functions";
import { Upload, X } from "lucide-react";
import { toast } from "sonner";

type Props = {
  value: string;
  onChange: (url: string) => void;
  tenantId?: string;
  kind?: "gallery" | "testimonial" | "hero";
  label?: string;
};

export function ImageUpload({ value, onChange, tenantId, kind = "gallery", label = "Imagen" }: Props) {
  const fn = useServerFn(uploadLandingImage);
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const handleFile = async (file: File) => {
    if (file.size > 6 * 1024 * 1024) {
      toast.error("La imagen excede 6 MB");
      return;
    }
    if (!file.type.startsWith("image/")) {
      toast.error("Selecciona un archivo de imagen");
      return;
    }
    setBusy(true);
    try {
      const buf = await file.arrayBuffer();
      let binary = "";
      const bytes = new Uint8Array(buf);
      for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
      const dataBase64 = btoa(binary);
      const res = await fn({ data: { tenantId, filename: file.name, contentType: file.type, dataBase64, kind } });
      onChange(res.url);
      toast.success("Imagen subida");
    } catch (e: any) {
      toast.error(e?.message ?? "Error al subir");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div>
      <label className="block text-xs font-medium text-muted-foreground">{label}</label>
      <div className="mt-1 space-y-2">
        {value ? (
          <div className="relative inline-block">
            <img src={value} alt="" className="h-24 w-24 rounded-md border border-border object-cover" />
            <button
              type="button"
              onClick={() => onChange("")}
              className="absolute -right-2 -top-2 rounded-full bg-destructive p-1 text-destructive-foreground"
              aria-label="Quitar imagen"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ) : null}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-xs hover:bg-muted disabled:opacity-60"
          >
            <Upload className="h-3.5 w-3.5" />
            {busy ? "Subiendo…" : value ? "Reemplazar" : "Subir imagen"}
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
            }}
          />
        </div>
        <input
          type="url"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="o pega una URL https://…"
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs"
        />
      </div>
    </div>
  );
}
