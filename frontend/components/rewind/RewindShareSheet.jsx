"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Download, Link2, Share2, X } from "lucide-react";
import { pictureFile, shareText } from "@/lib/rewind";

/*
 * The story picture (1080 x 1920) with ways to send it out. On a phone the
 * browser's share menu leads to WhatsApp Status and Instagram Stories, with the
 * link as the caption. Instagram doesn't accept a link from outside, so the link
 * is also copied, ready for its Link sticker.
 */
export default function RewindShareSheet({ picture, onClose }) {
  const closeRef = useRef(null);
  const [copied, setCopied] = useState(false);
  const [note, setNote] = useState("");
  const file = useMemo(() => pictureFile(picture.png, picture.year), [picture]);
  const canShare = !!file && typeof navigator !== "undefined" && !!navigator.canShare?.({ files: [file] });

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(picture.link);
      setCopied(true);
      return true;
    } catch {
      return false;
    }
  };

  const share = async () => {
    copy();
    try {
      await navigator.share({ files: [file], text: shareText(picture) });
    } catch (err) {
      if (err?.name !== "AbortError") setNote("Sharing didn't open. Save the picture and post it from your gallery.");
    }
  };

  const save = () => {
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    copy();
    setNote("Saved, and the link is copied. Post the picture to your status or story.");
  };

  return (
    <div className="absolute inset-0 z-10 flex items-end justify-center bg-black/70 sm:items-center sm:p-6" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section role="dialog" aria-modal="true" aria-labelledby="rewind-share-title"
        className="relative flex max-h-full w-full flex-col items-center gap-4 overflow-y-auto rounded-t-[28px] bg-white p-5 pb-[max(20px,env(safe-area-inset-bottom))] text-[#0e0d14] sm:w-auto sm:flex-row sm:items-center sm:gap-7 sm:rounded-[28px] sm:p-7">
        <button ref={closeRef} type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 grid h-11 w-11 place-items-center rounded-full hover:bg-black/5">
          <X size={20} />
        </button>
        <img src={picture.png} alt={`Your ${picture.year} Rewind card: ${picture.title}`} className="h-[min(44vh,460px)] w-auto rounded-2xl shadow-[0_20px_50px_-20px_rgba(14,13,20,0.6)] sm:h-[min(70vh,560px)]" />
        <div className="flex w-full flex-col gap-2.5 sm:w-72">
          <h2 id="rewind-share-title" className="pr-10 text-xl font-extrabold">Share your {picture.year}</h2>
          <p className="mb-1 text-sm leading-5 text-[#5a5768]">
            Made to fit WhatsApp Status and Instagram Stories. For a tappable link on Instagram, add the Link sticker and paste.
          </p>
          {canShare && (
            <button type="button" onClick={share} className="flex h-12 items-center justify-center gap-2 rounded-full bg-[#4a1fe8] px-5 text-sm font-bold text-white hover:bg-[#3d18c7]">
              <Share2 size={18} /> Share to status or story
            </button>
          )}
          <button type="button" onClick={save} disabled={!file} className={`flex h-12 items-center justify-center gap-2 rounded-full px-5 text-sm font-bold ${canShare ? "bg-[#f1eff8] hover:bg-[#e6e2f3]" : "bg-[#4a1fe8] text-white hover:bg-[#3d18c7]"}`}>
            <Download size={18} /> Save picture
          </button>
          <button type="button" onClick={copy} className="flex h-12 items-center justify-center gap-2 rounded-full bg-[#f1eff8] px-5 text-sm font-bold hover:bg-[#e6e2f3]">
            {copied ? <Check size={18} /> : <Link2 size={18} />} {copied ? "Link copied" : "Copy app link"}
          </button>
          <p role="status" className="min-h-5 text-xs leading-5 text-[#5a5768]">{note}</p>
        </div>
      </section>
    </div>
  );
}
