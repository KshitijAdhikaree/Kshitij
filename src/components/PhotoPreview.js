import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { FiDownload, FiRotateCcw, FiShare2, FiX } from "react-icons/fi";

export default function PhotoPreview({ flight, photo, close }) {
  const dialog = useRef(null);
  const [url, setUrl] = useState("");
  const [notice, setNotice] = useState("");
  const [sharing, setSharing] = useState(false);
  const { file, name } = photo;
  useEffect(() => {
    const view = flight.current;
    const modal = dialog.current;
    const src = URL.createObjectURL(file);
    setUrl(src);
    view.photoOpen = true;
    modal.showModal();
    return () => {
      view.photoOpen = false;
      modal.close();
      URL.revokeObjectURL(src);
    };
  }, [file, flight]);

  async function share() {
    setSharing(true);
    setNotice("");
    try {
      const files = [file];
      if (navigator.share && navigator.canShare?.({ files })) {
        await navigator.share({ files, title: name });
      } else if (navigator.clipboard?.write && window.ClipboardItem) {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": file })]);
        setNotice("Photo copied. Paste it into a message to share.");
      } else {
        setNotice("Sharing isn’t available here. Download the photo to share it.");
      }
    } catch (error) {
      if (error.name !== "AbortError")
        setNotice("Couldn’t share the photo. Try downloading it instead.");
    } finally {
      setSharing(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      className="photo-preview"
      aria-labelledby="photo-title"
      onKeyDown={(event) => event.stopPropagation()}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <header>
        <h2 id="photo-title">Photo preview</h2>
        <small>1920 × 1080 · PNG</small>
        <button type="button" aria-label="Close preview" onClick={close}>
          <FiX aria-hidden="true" />
        </button>
      </header>
      {url && <Image unoptimized src={url} width={1920} height={1080} alt={name + " from space"} />}
      <p role="status">{notice}</p>
      <footer>
        <button type="button" onClick={close}>
          <FiRotateCcw aria-hidden="true" />
          Retake
        </button>
        <button type="button" onClick={share} disabled={sharing}>
          <FiShare2 aria-hidden="true" />
          Share
        </button>
        <a href={url} download={file.name}>
          <FiDownload aria-hidden="true" />
          Download
        </a>
      </footer>
    </dialog>
  );
}
