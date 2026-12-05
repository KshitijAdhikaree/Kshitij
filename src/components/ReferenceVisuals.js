import { useCallback, useEffect, useRef, useState } from "react";
import Head from "next/head";
import Image from "next/image";
import Link from "next/link";
import { Dialog } from "@/components/PortfolioUI";
import { photoGallery } from "@/data/photography";
import { longFormVideos, shortVideos, videoChannel } from "@/data/videography";

const videos = [...longFormVideos, ...shortVideos];

export default function ReferenceVisuals({ initialFilter = "all", fullGallery = false }) {
  const [filter, setFilter] = useState(initialFilter);
  const [photo, setPhoto] = useState(null);
  const [video, setVideo] = useState(null);
  const shortsRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  useEffect(() => {
    const row = shortsRef.current;
    if (!row) return undefined;
    const update = () => {
      setCanScrollLeft(row.scrollLeft > 1);
      setCanScrollRight(row.scrollLeft + row.clientWidth < row.scrollWidth - 1);
    };
    update();
    row.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    observer?.observe(row);
    return () => {
      row.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      observer?.disconnect();
    };
  }, [filter]);
  const scrollShorts = (direction) => {
    const row = shortsRef.current;
    if (!row) return;
    const card = row.querySelector("article");
    const step = card ? card.offsetWidth + 16 : row.clientWidth;
    row.scrollBy({
      left: direction * step,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  };
  const closePhoto = useCallback(() => setPhoto(null), []);
  const closeVideo = useCallback(() => setVideo(null), []);
  const photos = fullGallery ? photoGallery : photoGallery.slice(0, 3);
  const renderPhoto = (item, primary = false) => (
    <figure key={item.id} className={`visual-ref-photo ${primary ? "visual-ref-photo-main" : ""}`}>
      <button onClick={() => setPhoto(item)} aria-label={`View ${item.alt} photograph larger`}>
        <span className="visual-ref-photo-image">
          <Image src={item.image} alt={item.alt} fill sizes="(max-width: 767px) 100vw, 50vw" />
        </span>
        <span className="visual-ref-inspect">Inspect ↗</span>
      </button>
      <figcaption>
        <span>{item.title}</span>
        <span>{item.caption}</span>
      </figcaption>
    </figure>
  );
  return (
    <>
      <Head>
        <title>Visuals — Kshitij Adhikaree</title>
        <meta
          name="description"
          content="Photography and moving-image work by Kshitij Adhikaree."
        />
      </Head>
      <div className="visual-ref-page">
        <header className="visual-ref-intro">
          <div>
            <p className="home-ref-eyebrow">PHOTOGRAPHY · FILM</p>
            <h1>Visuals</h1>
            <p>Photographs made slowly, and moving images shaped by atmosphere.</p>
          </div>
          <div className="visual-ref-filters" aria-label="Filter visual disciplines">
            {[
              ["all", "All"],
              ["photography", "Photography"],
              ["film", "Film"],
            ].map(([id, label]) => (
              <button key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>
                {label}
              </button>
            ))}
          </div>
        </header>
        {filter !== "film" && (
          <section className="visual-ref-section">
            <div className="visual-ref-heading">
              <div>
                <p className="home-ref-eyebrow">01 · STILL ARCHIVE</p>
                <h2>Photography</h2>
              </div>
              <div className="visual-ref-heading-aside">
                <span>{String(photoGallery.length).padStart(2, "0")} SELECTED FRAMES</span>
                {!fullGallery && (
                  <Link href="/photography" className="home-ref-link">
                    Explore All Photography ↗
                  </Link>
                )}
              </div>
            </div>
            <div className="visual-ref-spread">
              {renderPhoto(photos[0], true)}
              <div className="visual-ref-supporting">
                {photos.slice(1).map((item) => renderPhoto(item))}
              </div>
            </div>
            {!fullGallery && (
              <div className="visual-ref-gallery-cta">
                <p>Browse the complete photography collection with full-size viewing.</p>
                <Link href="/photography" className="visual-ref-secondary">
                  Explore All Photography ↗
                </Link>
              </div>
            )}
          </section>
        )}
        {filter !== "photography" && (
          <section className="visual-ref-section">
            <div className="visual-ref-heading">
              <div>
                <p className="home-ref-eyebrow">02 · MOTION &amp; CINEMA</p>
                <h2>Film &amp; Motion</h2>
              </div>
              <a
                className="home-ref-link"
                href={videoChannel.href}
                target="_blank"
                rel="noreferrer"
              >
                YouTube ↗
              </a>
            </div>
            <article className="visual-ref-featured-film">
              <button
                className="visual-ref-film-image"
                onClick={() => setVideo(videos[0])}
                aria-label="Play featured film"
              >
                <Image
                  src={`https://i.ytimg.com/vi/${videos[0].videoId}/hqdefault.jpg`}
                  alt="Featured film preview"
                  fill
                  unoptimized
                  sizes="(max-width:767px) 100vw, 60vw"
                />
                <span className="visual-ref-play">▶</span>
              </button>
              <div className="visual-ref-film-copy">
                <p className="home-ref-eyebrow">FEATURED FILM</p>
                <h3>Moving images</h3>
                <p>A selected moving-image story shaped around atmosphere, rhythm, and place.</p>
                <div>
                  <button className="visual-ref-watch" onClick={() => setVideo(videos[0])}>
                    ▶ &nbsp; Watch film
                  </button>
                  <a
                    href={`https://www.youtube.com/watch?v=${videos[0].videoId}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open on YouTube ↗
                  </a>
                </div>
              </div>
            </article>
            <div className="visual-ref-shorts-heading">
              <h3>Short films</h3>
            </div>
            <div className="visual-ref-shorts-wrap">
              {canScrollLeft && (
                <button
                  className="visual-ref-shorts-arrow visual-ref-shorts-arrow-left"
                  type="button"
                  onClick={() => scrollShorts(-1)}
                  aria-label="Scroll shorts left"
                >
                  ←
                </button>
              )}
              <div className="visual-ref-shorts" ref={shortsRef} aria-label="Short films">
                {shortVideos.map((item, index) => (
                  <article key={item.videoId}>
                    <button
                      className="visual-ref-short-image"
                      onClick={() => setVideo(item)}
                      aria-label={`Play short film ${index + 1}`}
                    >
                      <Image
                        src={`https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`}
                        alt={`Short film ${index + 1} preview`}
                        fill
                        unoptimized
                        sizes="(max-width:767px) 100vw, 50vw"
                      />
                      <span className="visual-ref-short-play">▶</span>
                    </button>
                  </article>
                ))}
              </div>
              {canScrollRight && (
                <button
                  className="visual-ref-shorts-arrow visual-ref-shorts-arrow-right"
                  type="button"
                  onClick={() => scrollShorts(1)}
                  aria-label="Scroll shorts right"
                >
                  →
                </button>
              )}
            </div>
          </section>
        )}
        <section className="code-ref-contact">
          <div>
            <p className="home-ref-eyebrow">COMMISSIONS &amp; DIRECTION</p>
            <h2>Photo &amp; film commissions</h2>
            <p>Available for photography and moving-image collaborations.</p>
          </div>
          <button
            className="ui-button"
            onClick={() => window.dispatchEvent(new Event("portfolio:contact"))}
          >
            Inquire for shoots
          </button>
        </section>
      </div>
      {photo && (
        <PhotoViewer
          image={photo.image}
          title={photo.title}
          alt={photo.alt}
          onClose={closePhoto}
          onPrevious={() =>
            setPhoto(
              photoGallery[
                (photoGallery.indexOf(photo) + photoGallery.length - 1) % photoGallery.length
              ],
            )
          }
          onNext={() =>
            setPhoto(photoGallery[(photoGallery.indexOf(photo) + 1) % photoGallery.length])
          }
        />
      )}
      {video && (
        <Dialog title="Watch film" onClose={closeVideo} hideHeader outsideClose>
          <div
            className={`visual-ref-player ${shortVideos.some((item) => item.videoId === video.videoId) ? "is-short" : ""}`}
          >
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${video.videoId}?autoplay=1`}
              title="Video player"
              allow="autoplay; encrypted-media; picture-in-picture"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          </div>
        </Dialog>
      )}
    </>
  );
}
import PhotoViewer from "@/components/PhotoViewer";
