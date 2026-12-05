type Props = {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  className?: string;
  loading?: "eager" | "lazy";
  fetchPriority?: "high" | "low" | "auto";
  decoding?: "async" | "auto" | "sync";
  sizes?: string;
};

/** Prefer sibling .webp when the source is jpg/png (static Pages export). */
export function webpSibling(src: string): string | null {
  if (!src || src.startsWith("data:") || src.startsWith("blob:")) return null;
  if (/\.webp($|\?)/i.test(src)) return null;
  if (/\.(jpe?g|png)($|\?)/i.test(src)) {
    return src.replace(/\.(jpe?g|png)($|\?)/i, ".webp$2");
  }
  return null;
}

export default function SiteImg({
  src,
  alt,
  width,
  height,
  className,
  loading = "lazy",
  fetchPriority = "auto",
  decoding = "async",
  sizes,
}: Props) {
  const webp = webpSibling(src);
  // eslint-disable-next-line @next/next/no-img-element
  const img = (
    <img
      src={src}
      alt={alt}
      width={width}
      height={height}
      sizes={sizes}
      loading={loading}
      decoding={decoding}
      fetchPriority={fetchPriority}
      className={className}
    />
  );
  if (!webp) return img;
  return (
    <picture>
      <source srcSet={webp} type="image/webp" />
      {img}
    </picture>
  );
}
