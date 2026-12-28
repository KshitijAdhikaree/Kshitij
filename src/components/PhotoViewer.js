import Image from "next/image";
import { Dialog } from "@/components/PortfolioUI";

export default function PhotoViewer({ image, title, alt = title, caption, onClose, onPrevious, onNext, unoptimized = false, gamePreview = false }) {
  return (
    <Dialog title={title} onClose={onClose} hideHeader>
      <div className="gallery-ref-viewer">
        <Image
          className={gamePreview ? "game-screenshot" : undefined}
          src={image}
          alt={alt}
          width={image.width}
          height={image.height}
          loading="eager"
          unoptimized={unoptimized}
          sizes="(max-width: 600px) calc(100vw - 110px), calc(100vw - 150px)"
        />
        {caption && <p className="gallery-ref-viewer-caption">{caption}</p>}
      </div>
      <button
        className="gallery-ref-viewer-close"
        onClick={onClose}
        aria-label="Close image viewer"
      >
        ✕
      </button>
      {onPrevious && onNext && (
        <div className="gallery-ref-viewer-controls">
          <button aria-label="Previous image" onClick={onPrevious}>
            ←
          </button>
          <button aria-label="Next image" onClick={onNext}>
            →
          </button>
        </div>
      )}
    </Dialog>
  );
}
