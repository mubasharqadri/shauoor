/* eslint-disable @next/next/no-img-element -- Uploaded media is served from
   arbitrary local/remote paths and Next.js image optimisation is disabled for
   this deployment (next.config.ts → images.unoptimized). This wrapper keeps the
   native element but guarantees lazy loading and async decoding everywhere. */
import type { ImgHTMLAttributes } from "react";

export type AppImageProps = ImgHTMLAttributes<HTMLImageElement> & {
  src: string;
  alt: string;
};

/**
 * Native `<img>` with sane, performance-friendly defaults.
 * Use `loading="eager"` for above-the-fold hero imagery.
 */
export default function AppImage({
  src,
  alt,
  loading = "lazy",
  decoding = "async",
  ...rest
}: AppImageProps) {
  return <img src={src} alt={alt} loading={loading} decoding={decoding} {...rest} />;
}
