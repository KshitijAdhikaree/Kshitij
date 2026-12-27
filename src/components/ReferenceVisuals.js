import { useCallback, useEffect, useId, useRef, useState } from "react";
import Head from "next/head";
import Image from "next/image";
import Link from "next/link";
import { FiPlay } from "react-icons/fi";
import PhotoViewer from "@/components/PhotoViewer";
import { Dialog } from "@/components/PortfolioUI";
import { photoGallery } from "@/data/photography";
import { siteContent } from "@/data/siteContent";
import { longFormVideos, shortVideos } from "@/data/videography";

const featuredFilm = longFormVideos[0] ?? shortVideos[0];
const initialReel = Math.floor((shortVideos.length - 1) / 2);

const reelAngle = 360 / shortVideos.length;
const wheelRidges = Array.from({ length: 24 }, (_, index) => index * 15);

export function ShortFilmCarousel({ heading: Heading = "h3" }) {
  const ringRef = useRef(null);
  const stageRef = useRef(null);
  const wheelRef = useRef(null);
  const wheelDragRef = useRef(null);
  const wheelAngleRef = useRef(0);
  const gestureRef = useRef(null);
  const skipClickRef = useRef(false);
  const focusFrontRef = useRef(false);
  const headingId = useId();
  const ringId = useId();
  const [step, setStep] = useState(initialReel);
  const [isPlaying, setIsPlaying] = useState(false);
  const count = shortVideos.length;
  const activeReel = ((step % count) + count) % count;

  const turnWheel = useCallback((degrees) => {
    wheelAngleRef.current += degrees;
    wheelRef.current.style.setProperty("--wheel-angle", `${wheelAngleRef.current}deg`);
  }, []);

  const rotate = useCallback((direction, turnControl = true) => {
    if (turnControl) turnWheel(-direction * 24);
    setIsPlaying(false);
    setStep((previous) => previous + direction);
  }, [turnWheel]);

  useEffect(() => {
    const stage = stageRef.current;
    const wheel = wheelRef.current;
    let distance = 0;
    let lastInput = -Infinity;
    let lastStep = -Infinity;
    function handleWheel(event) {
      if (event.ctrlKey) return;
      const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY);
      // Vertical wheel gestures over the posters still scroll the page.
      if (!horizontal && event.currentTarget !== wheel) return;
      const delta = horizontal ? event.deltaX : event.deltaY;
      if (!delta) return;
      event.preventDefault();
      const now = event.timeStamp;
      if (now - lastInput > 180 || Math.sign(distance) !== Math.sign(delta)) distance = 0;
      lastInput = now;
      const pixels = delta * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 100 : 1);
      turnWheel(Math.max(-60, Math.min(60, -pixels * .65)));
      distance += pixels;
      if (Math.abs(distance) < 36 || now - lastStep < 180) return;
      rotate(Math.sign(distance), false);
      distance = 0;
      lastStep = now;
    }
    stage.addEventListener("wheel", handleWheel, { passive: false });
    wheel.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      stage.removeEventListener("wheel", handleWheel);
      wheel.removeEventListener("wheel", handleWheel);
    };
  }, [rotate, turnWheel]);

  useEffect(() => {
    if (!focusFrontRef.current) return;
    focusFrontRef.current = false;
    ringRef.current.children[activeReel].querySelector("button, iframe").focus({ preventScroll: true });
  }, [activeReel, isPlaying]);

  function handleWheelKey(event) {
    const directions = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 };
    const direction = directions[event.key];
    if (!direction) return;
    event.preventDefault();
    rotate(direction);
  }

  function startWheelDrag(event) {
    if (!event.isPrimary || event.button !== 0) return;
    wheelDragRef.current = { id: event.pointerId, x: event.clientX, lastX: event.clientX };
    event.currentTarget.dataset.dragging = "true";
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function dragWheel(event) {
    const drag = wheelDragRef.current;
    if (drag?.id !== event.pointerId) return;
    turnWheel((event.clientX - drag.lastX) * .8);
    drag.lastX = event.clientX;
    const steps = Math.trunc((drag.x - event.clientX) / 36);
    if (!steps) return;
    drag.x -= steps * 36;
    rotate(steps, false);
  }

  function playFrontReel() {
    const rotating = ringRef.current.getAnimations().some(
      (animation) => animation.playState === "running" || animation.pending,
    );
    if (rotating) return;
    focusFrontRef.current = true;
    setIsPlaying(true);
  }

  function handleKeyDown(event) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    focusFrontRef.current = true;
    rotate(event.key === "ArrowLeft" ? -1 : 1);
  }

  function startSwipe(event) {
    skipClickRef.current = false;
    if (event.isPrimary && event.pointerType !== "mouse") {
      gestureRef.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    }
  }

  function finishSwipe(event) {
    const start = gestureRef.current;
    if (start?.id !== event.pointerId) return;
    gestureRef.current = null;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) < 35 || Math.abs(dx) <= Math.abs(dy)) return;
    skipClickRef.current = true;
    rotate(dx < 0 ? 1 : -1);
  }

  return (
    <section className="visual-ref-shorts-panel" aria-labelledby={headingId}>
      <div className="visual-ref-shorts-heading">
        <Heading id={headingId}>Reels/Shorts</Heading>
      </div>
      <div className="visual-ref-shorts-carousel">
        <div
          className="visual-ref-shorts-stage"
          ref={stageRef}
          onPointerDown={startSwipe}
          onPointerUp={finishSwipe}
          onPointerCancel={() => { gestureRef.current = null; }}
          onClickCapture={(event) => {
            if (!skipClickRef.current || event.detail === 0) return;
            event.stopPropagation();
            skipClickRef.current = false;
          }}
        >
          <ul
            className="visual-ref-shorts"
            id={ringId}
            ref={ringRef}
            style={{ "--ring-angle": `${-step * reelAngle}deg` }}
            onKeyDown={handleKeyDown}
          >
            {shortVideos.map((item, index) => {
              const relative = (index - activeReel + count) % count;
              const isFront = relative === 0;
              const isVisible = isFront || relative === 1 || relative === count - 1;
              const poster = `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`;
              return (
                <li
                  key={item.videoId}
                  aria-current={isFront ? "true" : undefined}
                  aria-hidden={!isVisible ? "true" : undefined}
                  data-opposite={relative === count / 2 ? "true" : undefined}
                  style={{ "--reel-angle": `${index * reelAngle}deg` }}
                >
                  {isFront && isPlaying ? (
                    <div className="visual-ref-short-image visual-ref-short-player">
                      <iframe
                        src={`https://www.youtube-nocookie.com/embed/${item.videoId}?autoplay=1&playsinline=1`}
                        title={`Reel ${index + 1}`}
                        allow="autoplay; encrypted-media; picture-in-picture"
                        referrerPolicy="strict-origin-when-cross-origin"
                        allowFullScreen
                      />
                      <span className="visual-ref-short-swipe" aria-hidden="true" />
                    </div>
                  ) : (
                    <button
                      className="visual-ref-short-image"
                      type="button"
                      tabIndex={isVisible ? 0 : -1}
                      onClick={isFront ? playFrontReel : () => rotate(relative === 1 ? 1 : -1)}
                      aria-label={`${isFront ? "Play" : "Center"} reel ${index + 1}`}
                    >
                      <Image
                        src={poster}
                        alt=""
                        fill
                        unoptimized
                        draggable={false}
                      />
                      {isFront && (
                        <span className="visual-ref-short-play" aria-hidden="true">
                          <FiPlay />
                        </span>
                      )}
                    </button>
                  )}
                  <div className="visual-ref-short-image visual-ref-short-back" aria-hidden="true">
                    <Image src={poster} alt="" fill unoptimized draggable={false} />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="visual-ref-shorts-wheel-control">
          <div
            className="visual-ref-shorts-wheel"
            ref={wheelRef}
            role="spinbutton"
            tabIndex={0}
            aria-label="Choose a reel"
            aria-controls={ringId}
            aria-valuemin={1}
            aria-valuemax={count}
            aria-valuenow={activeReel + 1}
            aria-valuetext={`Reel ${activeReel + 1} of ${count}`}
            onKeyDown={handleWheelKey}
            onPointerDown={startWheelDrag}
            onPointerMove={dragWheel}
            onLostPointerCapture={(event) => {
              wheelDragRef.current = null;
              delete event.currentTarget.dataset.dragging;
            }}
          >
            <span className="visual-ref-shorts-wheel-window" aria-hidden="true">
              <span className="visual-ref-shorts-wheel-drum">
                {wheelRidges.map((angle) => (
                  <span key={angle} style={{ "--ridge-angle": `${angle}deg` }} />
                ))}
              </span>
            </span>
          </div>
        </div>
      </div>
      <span className="sr-only" role="status">Reel {activeReel + 1} of {count} selected.</span>
    </section>
  );
}

export function FeaturedFilm({ gallery = false }) {
  const [playing, setPlaying] = useState(false);
  const close = useCallback(() => setPlaying(false), []);
  const play = () => setPlaying(true);
  const { videoId } = featuredFilm;

  const poster = (
    <button className="visual-ref-film-image" type="button" onClick={play} aria-label="Play featured film">
      <Image
        src={`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`}
        alt=""
        fill
        unoptimized
        sizes={gallery ? "(max-width: 767px) 100vw, 1088px" : "(max-width: 767px) 100vw, 60vw"}
      />
      <span className="visual-ref-play" aria-hidden="true">▶</span>
    </button>
  );
  const youtubeLink = (
    <a
      className={gallery ? "home-ref-link" : undefined}
      href={`https://www.youtube.com/watch?v=${videoId}`}
      target="_blank"
      rel="noreferrer"
    >
      Watch on YouTube ↗
    </a>
  );

  return (
    <>
      {gallery ? (
        <section className="visual-ref-section gallery-ref-featured-film">
          <div className="visual-ref-heading">
            <h2>Featured film</h2>
            {youtubeLink}
          </div>
          {poster}
        </section>
      ) : (
        <article className="visual-ref-featured-film">
          {poster}
          <div className="visual-ref-film-copy">
            <h3>A film to start with</h3>
            <div>
              <button className="visual-ref-watch" type="button" onClick={play}>
                <span aria-hidden="true">▶ &nbsp;</span>Watch the film
              </button>
              {youtubeLink}
            </div>
          </div>
        </article>
      )}
      {playing && (
        <Dialog title="Watch film" onClose={close} hideHeader outsideClose>
          <div className="visual-ref-player">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1`}
              title="Featured film"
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

export default function ReferenceVisuals({ fullGallery = false }) {
  const [filter, setFilter] = useState("all");
  const [photo, setPhoto] = useState(null);
  const closePhoto = useCallback(() => setPhoto(null), []);
  const photos = fullGallery ? photoGallery : photoGallery.slice(0, 3);
  const renderPhoto = (item, primary = false) => (
    <figure key={item.id} className={`visual-ref-photo ${primary ? "visual-ref-photo-main" : ""}`}>
      <button onClick={() => setPhoto(item)} aria-label={`View photo: ${item.title}`}>
        <span className="visual-ref-photo-image">
          <Image src={item.image} alt={item.alt} fill sizes="(max-width: 767px) 100vw, 50vw" />
        </span>
        <span className="visual-ref-inspect" aria-hidden="true">View photo ↗</span>
      </button>
      <figcaption>{item.title}</figcaption>
    </figure>
  );
  return (
    <>
      <Head>
        <title>{`Visuals | ${siteContent.identity.name}`}</title>
        <meta
          name="description"
          content="Browse photos, films, and reels by Kshitij Adhikaree, from mountain mornings to city nights."
        />
      </Head>
      <div className="visual-ref-page">
        <header className="visual-ref-intro">
          <div>
            <h1>Visuals</h1>
            <p>
              I take my camera out for mountain mornings and city nights. Here are some of the
              photos, films, and reels I’ve made along the way.
            </p>
          </div>
          <div className="visual-ref-filters" role="group" aria-label="Filter by type of work">
            {[
              ["all", "All"],
              ["photography", "Photography"],
              ["film", "Video"],
            ].map(([id, label]) => (
              <button key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>
                {label}
              </button>
            ))}
          </div>
        </header>
        {filter !== "film" && (
          <section className="visual-ref-section">
            <div className="visual-ref-heading visual-ref-heading-with-button">
              <h2>Photography</h2>
              {!fullGallery && (
                <Link href="/photography" className="visual-ref-secondary">
                  See all photos →
                </Link>
              )}
            </div>
            <div className="visual-ref-spread">
              {renderPhoto(photos[0], true)}
              <div className="visual-ref-supporting">
                {photos.slice(1).map((item) => renderPhoto(item))}
              </div>
            </div>
          </section>
        )}
        <div className="visual-ref-film-group">
          {filter !== "photography" && (
            <section className="visual-ref-section">
              <div className="visual-ref-heading visual-ref-heading-with-button">
                <h2>Films and reels</h2>
                <Link href="/videography" className="visual-ref-secondary">
                  See all videos →
                </Link>
              </div>
              <FeaturedFilm />
              <ShortFilmCarousel />
            </section>
          )}
          <section className="code-ref-contact">
            <div>
              <h2>Have a shoot in mind?</h2>
              <p>Tell me what you’d like to photograph or film. I’d love to hear what you’re planning.</p>
            </div>
            <button
              className="ui-button"
              onClick={() => window.dispatchEvent(new Event("portfolio:contact"))}
            >
              Get in touch
            </button>
          </section>
        </div>
      </div>
      {photo && (
        <PhotoViewer
          image={photo.image}
          title={photo.title}
          alt={photo.alt}
          caption={photo.title}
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
    </>
  );
}
