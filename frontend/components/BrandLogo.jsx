// Light-theme and dark-theme versions of the logo; Tailwind's `dark:` variant
// (the same class ThemeContext puts on <html>) shows the right one.
// The -144.webp files are 144px lossless copies of logo-icon-light.png and
// logo-icon-dark.png (512px, 199 KB and 151 KB). The mark is never shown larger
// than 40px, so the copies are enough on any screen; for a bigger logo use the PNG.
export default function BrandLogo({ className = "", alt = "SplitEase", ...rest }) {
  return (
    <>
      <img src="/logo-icon-light-144.webp" alt={alt} className={`${className} dark:hidden`} {...rest} />
      <img src="/logo-icon-dark-144.webp" alt={alt} className={`${className} hidden dark:block`} {...rest} />
    </>
  );
}
