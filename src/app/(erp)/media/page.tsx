"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import ErpShell from "@/components/ErpShell";
import { useToast } from "@/components/Providers";
import { MEDIA_LINK_TYPES } from "@/lib/options";
import { Plus, Trash2, Upload, X } from "lucide-react";
import AppImage from "@/components/AppImage";
import { readJson } from "@/lib/http";
import EntrySuccessActions from "@/components/EntrySuccessActions";

export default function MediaLibraryPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState({
    title: "",
    url: "",
    mediaType: "image",
    linkType: "Donee",
    linkId: "",
    linkLabel: "",
    caption: "",
  });

  const { data, isLoading } = useQuery({
    queryKey: ["media-library"],
    queryFn: async () => (await fetch("/api/media")).json(),
  });

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await readJson(res);
      if (res.ok && json.url) {
        setForm((p) => ({
          ...p,
          url: json.url,
          mediaType: json.mediaType || "image",
          title: p.title || file.name,
        }));
        toast("Media uploaded");
      }
    } finally {
      setUploading(false);
    }
  };

  const [savedMedia, setSavedMedia] = useState<Record<string, unknown> | null>(null);

  const createMut = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.error || "Failed to save media");
      return json;
    },
    onSuccess: (json) => {
      qc.invalidateQueries({ queryKey: ["media-library"] });
      toast("Media asset saved");
      // Stay in the form: show print / new actions for the saved asset.
      setSavedMedia((json?.row as Record<string, unknown>) ?? { ...form });
    },
  });

  const rows = data?.rows || [];
  const savedIndex = savedMedia
    ? rows.findIndex((row: { id: number }) => row.id === Number(savedMedia.id))
    : -1;
  const nav = {
    previous: savedIndex > 0 ? rows[savedIndex - 1] : null,
    next: savedIndex >= 0 && savedIndex < rows.length - 1 ? rows[savedIndex + 1] : null,
    position: savedIndex >= 0 ? `${savedIndex + 1} of ${rows.length}` : undefined,
  };

  return (
    <ErpShell
      title="Media Library"
      subtitle="Field photos & videos linked to Donees, Campaigns, Missions, Posts & Donors"
      actions={
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-emerald-800 text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" /> Upload / Link Media
        </button>
      }
    >
      {isLoading ? (
        <div className="p-8 text-center text-sm text-slate-500">Loading gallery...</div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {rows.map((m: { id: number; title: string; url: string; mediaType: string; linkType: string; linkLabel: string; caption: string }) => (
            <div key={m.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm flex flex-col justify-between">
              <div>
                {m.mediaType === "video" ? (
                  <video src={m.url} controls className="h-44 w-full object-cover bg-black" />
                ) : (
                  <AppImage src={m.url} alt={m.title} className="h-44 w-full object-cover" />
                )}
                <div className="p-3.5 space-y-1 text-xs">
                  <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 font-bold text-[10px]">
                    {m.linkType} {m.linkLabel ? `· ${m.linkLabel}` : ""}
                  </span>
                  <div className="font-bold text-slate-900">{m.title}</div>
                  <div className="text-slate-600">{m.caption}</div>
                </div>
              </div>
              <div className="px-3.5 py-2 border-t border-slate-100 flex justify-end">
                <button
                  onClick={async () => {
                    await fetch(`/api/media/${m.id}`, { method: "DELETE" });
                    qc.invalidateQueries({ queryKey: ["media-library"] });
                    toast("Deleted");
                  }}
                  className="text-rose-600 hover:bg-rose-50 p-1 rounded"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMut.mutate();
            }}
            className="entry-form bg-white rounded-2xl max-w-md w-full p-5 space-y-3 shadow-xl"
          >
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-slate-900">Upload or Link Field Media</h3>
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  setSavedMedia(null);
                }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {savedMedia && (
              <EntrySuccessActions
                title={`Media ${String(savedMedia.title ?? "")}`}
                summary={`Media saved · ${String(savedMedia.mediaType ?? "image")}`}
                fields={[
                  { label: "Title", value: String(savedMedia.title ?? "") },
                  { label: "Type", value: String(savedMedia.mediaType ?? "") },
                  { label: "Linked To", value: `${String(savedMedia.linkType ?? "")} ${String(savedMedia.linkId ?? "")}`.trim() || "-" },
                  { label: "Caption", value: String(savedMedia.caption ?? "") },
                  { label: "URL", value: String(savedMedia.url ?? "") },
                ]}
                onNew={() => {
                  setSavedMedia(null);
                  setForm({ ...form, title: "", caption: "", url: "" });
                }}
                onClose={() => {
                  setModalOpen(false);
                  setSavedMedia(null);
                }}
                onPrev={
                  nav.previous
                    ? () => setSavedMedia(nav.previous as unknown as Record<string, unknown>)
                    : undefined
                }
                onNext={
                  nav.next
                    ? () => setSavedMedia(nav.next as unknown as Record<string, unknown>)
                    : undefined
                }
                hasPrev={Boolean(nav.previous)}
                hasNext={Boolean(nav.next)}
                position={nav.position}
                busy={createMut.isPending}
              />
            )}
            <label className="flex items-center justify-center gap-2 border-2 border-dashed border-emerald-300 rounded-xl p-4 cursor-pointer text-xs font-semibold text-emerald-800">
              <Upload className="w-4 h-4" />
              {uploading ? "Uploading..." : "Upload Photo/Video File"}
              <input type="file" accept="image/*,video/*" onChange={handleFile} className="hidden" />
            </label>
            <input
              required
              value={form.url}
              onChange={(e) => setForm({ ...form, url: e.target.value })}
              placeholder="Or paste image/video URL..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Media Title *"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <select value={form.mediaType} onChange={(e) => setForm({ ...form, mediaType: e.target.value })} className="rounded-lg border px-3 py-2 text-sm bg-white">
                <option value="image">Image</option>
                <option value="video">Video</option>
              </select>
              <select value={form.linkType} onChange={(e) => setForm({ ...form, linkType: e.target.value })} className="rounded-lg border px-3 py-2 text-sm bg-white">
                {MEDIA_LINK_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <input
              value={form.linkLabel}
              onChange={(e) => setForm({ ...form, linkLabel: e.target.value })}
              placeholder="Linked Record Label (e.g. Amina Bibi)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <textarea
              rows={2}
              value={form.caption}
              onChange={(e) => setForm({ ...form, caption: e.target.value })}
              placeholder="Caption..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-emerald-800 text-white text-xs font-bold">
              Save Media Asset
            </button>
          </form>
        </div>
      )}
    </ErpShell>
  );
}
