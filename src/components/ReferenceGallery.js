import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import MediaGalleryLayout from "@/components/MediaGalleryLayout";
import PhotoViewer from "@/components/PhotoViewer";
import { photoGallery } from "@/data/photography";

const galleryOrder = [
  "09",
  "11",
  "01",
  "13",
  "03",
  "12",
  "05",
  "14",
  "02",
  "10",
  "08",
  "04",
  "06",
  "07",
].map((id) => {
  const photo = photoGallery.find((item) => item.id === id);
  if (!photo) throw new Error(`Unknown gallery photo: ${id}`);
  return photo;
});

export default function ReferenceGallery() {
  const [selected, setSelected] = useState(null);
  const galleryRef = useRef(null);
  const [galleryWidth, setGalleryWidth] = useState(1088);
  useEffect(() => {
    const gallery = galleryRef.current;
    if (!gallery) return undefined;
    const update = () => setGalleryWidth(gallery.clientWidth);
    update();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    observer?.observe(gallery);
    window.addEventListener("resize", update);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);
  const rows = [];
  const gap = 12;
  const targets = galleryWidth < 600 ? [185, 165, 180] : [290, 250, 280];
  let start = 0;
  while (start < galleryOrder.length) {
    const remaining = galleryOrder.length - start;
    const target = targets[rows.length % targets.length];
    let bestCount = 1;
    let bestScore = Infinity;
    let ratio = 0;
    for (let count = 1; count <= Math.min(4, remaining); count += 1) {
      const image = galleryOrder[start + count - 1].image;
      ratio += image.width / image.height;
      const height = (galleryWidth - gap * (count - 1)) / ratio;
      if ((count < 2 && remaining > 1) || remaining - count === 1) continue;
      const score = Math.abs(height - target);
      if (score < bestScore) {
        bestScore = score;
        bestCount = count;
      }
    }
    rows.push(
      galleryOrder
        .slice(start, start + bestCount)
        .map((photo, offset) => ({ photo, index: start + offset })),
    );
    start += bestCount;
  }
  const close = useCallback(() => setSelected(null), []);
  const frame = (photo, index) => (
    <figure className="gallery-ref-frame" key={photo.id}>
      <button
        onClick={() => setSelected(photo)}
        aria-label={`Open “${photo.title}” in the fullscreen viewer`}
        aria-describedby={`photo-caption-${photo.id}`}
      >
        <Image
          src={photo.image}
          alt={photo.alt}
          priority={index === 0}
          sizes="(max-width:600px) 50vw, (max-width:900px) 33vw, 25vw"
        />
        <span className="gallery-ref-expand" aria-hidden="true">
          ⤢
        </span>
      </button>
      <figcaption id={`photo-caption-${photo.id}`}>{photo.caption}</figcaption>
    </figure>
  );
  return (
    <>
      <MediaGalleryLayout
        title="Photography"
        description="Browse Kshitij Adhikaree’s photographs of mountain light, misty valleys, and everyday scenes."
        intro="I’m drawn to the way light changes a place, whether it’s a mountain catching the sun or a mural lit up after dark. Open any photo for a closer look."
        channel={{ href: "https://www.instagram.com/life.on.the.horizon/", label: "More photos on Instagram" }}
      >
        <section
          className="gallery-ref-grid"
          ref={galleryRef}
          aria-label="Photo gallery"
        >
          {rows.map((row, rowIndex) => (
            <div className="gallery-ref-row" key={rowIndex}>
              {row.map(({ photo, index }) => (
                <div
                  className="gallery-ref-item"
                  style={{ flex: `${photo.image.width / photo.image.height} 1 0` }}
                  key={photo.id}
                >
                  {frame(photo, index)}
                </div>
              ))}
            </div>
          ))}
        </section>
      </MediaGalleryLayout>
      {selected && (
        <PhotoViewer
          image={selected.image}
          title={selected.title}
          alt={selected.alt}
          caption={selected.caption}
          onClose={close}
          onPrevious={() =>
            setSelected(
              galleryOrder[
                (galleryOrder.indexOf(selected) + galleryOrder.length - 1) % galleryOrder.length
              ],
            )
          }
          onNext={() =>
            setSelected(galleryOrder[(galleryOrder.indexOf(selected) + 1) % galleryOrder.length])
          }
        />
      )}
    </>
  );
}
