import Image from "next/image";
import { toIndigo } from "@/lib/indigoAccent";
import styles from "./BlogCover.module.css";

// Cover art for a guide. The photo is shown clean, and the post's keywords sit
// in a small label cut into the cover's top-left corner. A post with no photo
// gets its first keyword set large on a blueprint panel instead.

// Keywords come from post data and may carry emoji; the site shows none.
const tidy = (text) => String(text).replace(/\p{Extended_Pictographic}️?/gu, "").replace(/\s{2,}/g, " ").trim();
const sameWord = (text) => String(text || "").toLowerCase().replace(/[^a-z0-9]+/g, "");

// The first keyword always shows; more are added while the label stays short
// enough for the cover (`budget` is the total number of characters).
function countThatFit(labels, budget) {
  let used = 0;
  let count = 0;
  for (const label of labels) {
    if (count > 0 && used + label.length > budget) break;
    used += label.length;
    count += 1;
  }
  return count;
}

export default function BlogCover({ post, compact = false, fill = false, editorial = false }) {
  const { image, alt = "", c1: rawC1 = "#767AC7", c2: rawC2 = "#9389F4", chips = [], objectPosition } = post.cover || {};
  const c1 = toIndigo(rawC1);
  const c2 = toIndigo(rawC2);
  const gridId = `bg-grid-${post.slug}${compact ? "-c" : fill ? "-f" : ""}`;

  const keywords = chips.map(tidy).filter(Boolean);
  // No photo: the first keyword becomes the artwork.
  const headline = image ? "" : keywords[0] || post.category || "";
  // The label skips what is already printed beside the cover.
  const taken = [sameWord(post.category), sameWord(headline)];
  const labels = editorial ? [] : keywords.filter((keyword) => !taken.includes(sameWord(keyword))).slice(0, 3);
  const narrowCount = countThatFit(labels, 20); // grid cards and phones
  const wideCount = compact ? narrowCount : countThatFit(labels, 36); // featured cover on desktop

  return (
    <div
      aria-label={alt || undefined}
      role={alt ? "img" : undefined}
      className={`${styles.cover} ${image ? "" : styles.bare} ${editorial ? styles.editorial : ""} relative w-full overflow-hidden bg-[#070707] ${
        fill
          ? "aspect-[16/9] md:aspect-auto md:h-full md:min-h-[320px]"
          : compact
            ? "aspect-[16/8]"
            : "aspect-[16/9] sm:aspect-[21/8]"
      }`}
    >
      {image && (
        <Image
          src={image}
          alt=""
          fill
          priority={fill}
          sizes={fill ? "(min-width: 768px) 560px, 100vw" : compact ? "(min-width: 1024px) 340px, (min-width: 768px) 50vw, 100vw" : "(min-width: 1024px) 896px, 100vw"}
          style={objectPosition ? { objectPosition } : undefined}
          className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.025]"
        />
      )}

      {/* Dark accent wash ties every photo to the dark card (dark look only). */}
      <div
        className={`${styles.wash} absolute inset-0`}
        style={{
          background: image
            ? `linear-gradient(180deg, rgba(0,0,0,0.08), rgba(0,0,0,0.46)), radial-gradient(60% 90% at 8% 8%, ${c1}28, transparent 72%), radial-gradient(55% 80% at 94% 90%, ${c2}20, transparent 72%)`
            : `radial-gradient(65% 90% at 12% 8%, ${c1}38, transparent 68%), radial-gradient(60% 85% at 88% 92%, ${c2}30, transparent 68%), #070707`,
        }}
      />

      {/* Fine grid */}
      {!editorial && <svg className={`${styles.grid} absolute inset-0 h-full w-full opacity-[0.09]`}>
        <defs>
          <pattern id={gridId} width="34" height="34" patternUnits="userSpaceOnUse">
            <path d="M 34 0 L 0 0 0 34" fill="none" stroke="white" strokeOpacity="0.22" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${gridId})`} />
      </svg>}

      {/* Diagonal light beam */}
      {!editorial && <div
        className={`${styles.beam} absolute -inset-y-1/2 left-[30%] w-[26%] rotate-[24deg]`}
        style={{ background: `linear-gradient(90deg, transparent, ${c2}12, transparent)` }}
      />}

      {headline && (
        <span
          aria-hidden="true"
          className={`${styles.word} ${compact ? styles.wordSmall : ""} ${editorial ? styles.wordCentered : ""}`}
        >
          {headline}
        </span>
      )}

      {/* Keyword label, cut into the top-left corner */}
      {labels.length > 0 && (
        <div aria-hidden="true" className={`${styles.tab} ${compact ? styles.tabSmall : ""}`}>
          <span className={styles.dot} />
          {labels.slice(0, wideCount).map((label, i) => (
            <span key={`${i}-${label}`} className={`${styles.label} ${i >= narrowCount ? styles.wideOnly : ""}`}>
              {label}
            </span>
          ))}
        </div>
      )}

      {editorial && (
        <div
          className={`${styles.fade} pointer-events-none absolute inset-x-0 top-0 h-[32%]`}
          style={{ background: "linear-gradient(to bottom, #000 0%, rgba(0,0,0,0.85) 18%, rgba(0,0,0,0.35) 60%, transparent 100%)" }}
        />
      )}

      {/* Fade into the dark card: bottom when stacked, right edge in fill layout */}
      <div
        className={`${styles.fade} pointer-events-none absolute inset-x-0 bottom-0 ${editorial ? "h-[48%]" : "h-14 bg-gradient-to-t from-[#0A0A0A] to-transparent"} ${
          fill ? "md:hidden" : ""
        }`}
        style={editorial ? { background: "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.35) 35%, rgba(0,0,0,0.85) 75%, #000 100%)" } : undefined}
      />
      {fill && (
        <div className={`${styles.fade} hidden md:block absolute inset-y-0 right-0 w-20 bg-gradient-to-l from-[#0A0A0A] to-transparent`} />
      )}
    </div>
  );
}
