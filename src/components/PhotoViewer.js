import Image from "next/image";
import { Dialog } from "@/components/PortfolioUI";

export default function PhotoViewer({ image, title, alt = title, onClose, onPrevious, onNext }) {
  return (
    <Dialog title={title} onClose={onClose} hideHeader>
      <div className="gallery-ref-viewer">
        <Image src={image} alt={alt} width={image.width} height={image.height} />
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
