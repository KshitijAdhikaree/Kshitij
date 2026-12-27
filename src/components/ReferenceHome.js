import { useCallback, useEffect, useRef, useState } from "react";
import { FiMaximize, FiMinimize, FiPause, FiPlay, FiVolume2, FiVolumeX } from "react-icons/fi";
import Head from "next/head";
import Image from "next/image";
import Link from "next/link";
import PhotoViewer from "@/components/PhotoViewer";
import { photoGallery } from "@/data/photography";
import { longFormVideos, shortVideos } from "@/data/videography";
import { siteContent } from "@/data/siteContent";
import { work } from "@/data/work";
import portrait from "../../public/images/profile/profile1.png";

const slides = photoGallery.filter(
  (item) => item.image.width > item.image.height && !["03", "04", "07", "08"].includes(item.id),
);
const featured = work.find((item) => item.slug === "tuno");
const appPreview = work.find((item) => item.slug === "composia");
const videoPreviews = [
  { video: longFormVideos[0], label: "Explore my films" },
  { video: shortVideos[0], label: "Explore reels and shorts" },
];

function useFullscreenSlideshow() {
  const heroRef = useRef(null);
  const toggleRef = useRef(null);
  const [fullscreen, setFullscreen] = useState(false);

  function measureCrop(hero) {
    const rect = hero.getBoundingClientRect();
    const { innerWidth: width, innerHeight: height } = window;
    // Start the contained image at the size and center of the original cover crop.
    // Both photos can be visible during a slideshow crossfade.
    hero.style.setProperty("--start-x", `${rect.left + (rect.width - width) / 2}px`);
    hero.style.setProperty("--start-y", `${rect.top + (rect.height - height) / 2}px`);
    hero.querySelectorAll(".home-ref-slide").forEach((image, index) => {
      const photo = slides[index].image;
      const cover = Math.max(rect.width / photo.width, rect.height / photo.height);
      const fit = Math.min(width / photo.width, height / photo.height);
      image.style.setProperty("--start-scale", String(cover / fit));
    });
  }

  const returnToPage = useCallback(() => {
    const hero = heroRef.current;
    if (!hero || hero.dataset.exiting) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setFullscreen(false);
      return;
    }

    // Measure the current page crop before paint, including any rotation or resize.
    hero.dataset.exiting = "true";
    hero.classList.remove("is-fullscreen");
    measureCrop(hero);
    hero.classList.add("is-fullscreen");
    const slide = hero.querySelector(".home-ref-slide.is-active");
    const motion = slide.getAnimations().find(a => a.animationName === "fullscreen-photo-enter");
    const finish = () => {
      if (hero.dataset.exiting) setFullscreen(false);
    };
    if (motion) motion.finished.then(finish, finish);
    else finish();
  }, []);

  const exit = useCallback(() => {
    if (document.fullscreenElement === heroRef.current) {
      document.exitFullscreen().catch(returnToPage);
    } else {
      returnToPage();
    }
  }, [returnToPage]);

  function enter() {
    const hero = heroRef.current;
    measureCrop(hero);
    setFullscreen(true);
    // Keep the viewport-filling layout if native fullscreen is unavailable.
    if (document.fullscreenEnabled) {
      hero.requestFullscreen().catch(() => {});
    }
  }

  useEffect(() => {
    if (!fullscreen) return;
    const hero = heroRef.current;
    const button = toggleRef.current;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    button.focus({ preventScroll: true });
    let timer;
    function reveal() {
      delete hero.dataset.idle;
      clearTimeout(timer);
      timer = setTimeout(() => { hero.dataset.idle = "true"; }, 3000);
    }
    function handleKey(event) {
      reveal();
      if (event.key === "Escape") exit();
      if (event.key === "Tab") {
        const first = hero.querySelector(".home-ref-play-toggle");
        if (document.activeElement === (event.shiftKey ? first : button)) {
          event.preventDefault();
          (event.shiftKey ? button : first).focus();
        }
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        event.stopPropagation();
      }
    }
    function syncFullscreen() {
      if (document.fullscreenElement !== hero) returnToPage();
    }
    reveal();
    hero.addEventListener("pointermove", reveal);
    hero.addEventListener("pointerdown", reveal);
    document.addEventListener("keydown", handleKey);
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => {
      clearTimeout(timer);
      delete hero.dataset.idle;
      if (hero.dataset.exiting && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        hero.querySelector(".home-ref-hero-inner").animate(
          [{ opacity: 0 }, { opacity: 1 }],
          { duration: 180, easing: "ease-out" },
        );
      }
      delete hero.dataset.exiting;
      hero.removeEventListener("pointermove", reveal);
      hero.removeEventListener("pointerdown", reveal);
      document.removeEventListener("keydown", handleKey);
      document.removeEventListener("fullscreenchange", syncFullscreen);
      document.body.style.overflow = overflow;
      button.focus({ preventScroll: true });
    };
  }, [fullscreen, exit, returnToPage]);

  return { heroRef, toggleRef, fullscreen, toggle: fullscreen ? exit : enter };
}

function HomepageMusic() {
  const audioRef = useRef(null);
  const buttonRef = useRef(null);
  const [muted, setMuted] = useState(false);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    const audio = audioRef.current;
    audio.volume = 0.15;
    let active = true;

    function retry(event) {
      if (buttonRef.current?.contains(event.target) || audio.muted) return;
      if (audio.paused) start();
    }

    function stopListening() {
      window.removeEventListener("click", retry);
      window.removeEventListener("keydown", retry);
    }

    function start() {
      audio.play().catch((error) => {
        if (!active || error.name === "AbortError") return;
        setBlocked(true);
        if (error.name === "NotAllowedError") {
          window.addEventListener("click", retry);
          window.addEventListener("keydown", retry);
        }
      });
    }

    audio.addEventListener("playing", stopListening);
    start();
    return () => {
      active = false;
      stopListening();
      audio.removeEventListener("playing", stopListening);
      audio.pause();
    };
  }, []);

  function toggleSound() {
    const audio = audioRef.current;
    audio.muted = !muted && !blocked;
    setMuted(audio.muted);
    if (!audio.muted && audio.paused) {
      audio.play().catch(() => setBlocked(true));
    }
  }

  const label = muted ? "Unmute music" : blocked ? "Play music" : "Mute music";
  return (
    <>
      <audio ref={audioRef} src="/audio/calima-full-moon.mp3" loop onPlaying={() => setBlocked(false)} />
      <button
        ref={buttonRef}
        type="button"
        className="home-ref-play-toggle"
        aria-label={label}
        title={label}
        onClick={toggleSound}
      >
        {muted || blocked ? <FiVolumeX aria-hidden="true" /> : <FiVolume2 aria-hidden="true" />}
      </button>
    </>
  );
}

export default function ReferenceHome() {
  const { heroRef, toggleRef, fullscreen, toggle } = useFullscreenSlideshow();
  const [slide, setSlide] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [tab, setTab] = useState("photos");
  const [photo, setPhoto] = useState(null);
  const close = useCallback(() => setPhoto(null), []);
  useEffect(() => {
    setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);
  useEffect(() => {
    if (!playing) return undefined;
    const timer = window.setInterval(() => setSlide((index) => (index + 1) % slides.length), 3000);
    return () => window.clearInterval(timer);
  }, [playing]);
  const scrollTo = (id) =>
    document
      .getElementById(id)
      ?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      });
  return (
    <>
      <Head>
        <title>{`${siteContent.identity.name} | Photography, Video & Apps`}</title>
        <meta
          name="description"
          content="Explore photography, films, reels, and apps by Kshitij Adhikaree, a photographer, filmmaker, and developer based in Kathmandu, Nepal."
        />
      </Head>
      <section
        ref={heroRef}
        className={fullscreen ? "home-ref-hero is-fullscreen" : "home-ref-hero"}
        role={fullscreen ? "dialog" : undefined}
        aria-modal={fullscreen || undefined}
        aria-label="Featured photography"
      >
        {fullscreen && (
          <div className="home-ref-backdrop" aria-hidden="true">
            {slides.map((item, index) => (
              <div
                key={item.id}
                className={`home-ref-color-wash ${index === slide ? "is-active" : ""}`}
                style={{ backgroundImage: `url("${item.image.blurDataURL || item.image.src}")` }}
              />
            ))}
          </div>
        )}
        <div className="home-ref-photos">
          {slides.map((item, index) => (
            <Image
              key={item.id}
              src={item.image}
              alt={index === slide ? item.alt : ""}
              fill
              priority={index === 0}
              sizes="100vw"
              className={`home-ref-slide ${index === slide ? "is-active" : ""}`}
            />
          ))}
        </div>
        <div className="home-ref-shade" />
        <div className="home-ref-hero-inner">
          {fullscreen && (
            <Image
              className="home-ref-fullscreen-logo"
              src="/images/logo/2.svg"
              width={40}
              height={40}
              alt="Kshitij Adhikaree"
            />
          )}
          <div className="home-ref-hero-copy">
            <p className="home-ref-eyebrow">{siteContent.identity.location}</p>
            <h1>Hi, I’m {siteContent.identity.name}.</h1>
            <p>
              I take photos of places and everyday life, make films and reels, and build apps and websites.
            </p>
            <div className="home-ref-hero-actions">
              <button onClick={() => scrollTo("explore")}>Explore my work ↓</button>
              <button onClick={() => scrollTo("featured-apps")}>See my featured app ↓</button>
            </div>
          </div>
          <div className="home-ref-slideshow-controls">
            <div className="home-ref-control-pill" role="group" aria-label="Slideshow controls">
              <button
                className="home-ref-play-toggle"
                type="button"
                onClick={() => setPlaying((value) => !value)}
                aria-label={playing ? "Pause slideshow" : "Play slideshow"}
                title={playing ? "Pause slideshow" : "Play slideshow"}
              >
                {playing ? <FiPause aria-hidden="true" /> : <FiPlay aria-hidden="true" />}
              </button>
              <span className="home-ref-control-divider" aria-hidden="true" />
              <HomepageMusic />
            </div>
            <button
              ref={toggleRef}
              className="home-ref-play-toggle home-ref-fullscreen-toggle"
              type="button"
              onClick={toggle}
              aria-label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
              title={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            >
              {fullscreen ? <FiMinimize aria-hidden="true" /> : <FiMaximize aria-hidden="true" />}
            </button>
            <div
              className="home-ref-indicators"
              style={{ "--slide-count": slides.length }}
              role="group"
              aria-label="Choose a photo"
            >
              {slides.map((item, index) => (
                <button
                  key={item.id}
                  onClick={() => setSlide(index)}
                  aria-label={`Show photo: ${item.alt}`}
                  aria-pressed={slide === index}
                />
              ))}
            </div>
          </div>
        </div>
      </section>
      <div className="home-ref-content">
        <section id="explore" className="home-ref-section">
          <div className="home-ref-heading">
            <h2>Selected work</h2>
            <div className="home-ref-tabs" role="group" aria-label="Filter selected work">
              {[
                ["photos", "Photos"],
                ["videos", "Videos"],
                ["apps", "Apps"],
              ].map(([id, label]) => (
                <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          {tab === "photos" && (
            <div className="home-ref-photo-grid">
              <button
                className="home-ref-photo home-ref-photo-main"
                aria-label={`Open photo: ${photoGallery[0].alt}`}
                onClick={() => setPhoto(photoGallery[0])}
              >
                <span className="home-ref-image">
                  <Image
                    src={photoGallery[0].image}
                    alt={photoGallery[0].alt}
                    fill
                    sizes="(max-width: 767px) 100vw, 40vw"
                  />
                </span>
              </button>
              <div className="home-ref-photo-pair">
                {photoGallery.slice(1, 3).map((item) => (
                  <button
                    key={item.id}
                    className="home-ref-photo"
                    aria-label={`Open photo: ${item.alt}`}
                    onClick={() => setPhoto(item)}
                  >
                    <span className="home-ref-image">
                      <Image
                        src={item.image}
                        alt={item.alt}
                        fill
                        sizes="(max-width: 767px) 50vw, 60vw"
                      />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {tab === "videos" && (
            <div className="home-ref-video-grid">
              {videoPreviews.map(({ video, label }) => (
                <Link key={video.videoId} href="/videography" className="home-ref-video">
                  <span className="home-ref-image">
                    <Image
                      src={`https://i.ytimg.com/vi/${video.videoId}/hqdefault.jpg`}
                      alt=""
                      fill
                      unoptimized
                      sizes="(max-width: 767px) 100vw, 60vw"
                    />
                  </span>
                  <strong>{label} →</strong>
                </Link>
              ))}
            </div>
          )}
          {tab === "apps" && (
            <Link
              href={`/work/${appPreview.slug}`}
              className="home-ref-app-preview"
              aria-label={`See how ${appPreview.title} works`}
            >
              <span className="home-ref-image">
                <Image
                  src={appPreview.image}
                  alt=""
                  fill
                  sizes="(max-width: 767px) 100vw, 60vw"
                />
              </span>
              <span className="home-ref-app-preview-copy">
                <strong>{appPreview.title}</strong>
                <span>An app I built to help you practice framing photos and videos.</span>
                <span className="home-ref-link">See how {appPreview.title} works →</span>
              </span>
            </Link>
          )}
        </section>
        <section id="featured-apps" className="home-ref-section">
          <div className="home-ref-heading home-ref-heading-border">
            <h2>Featured app</h2>
            <Link className="home-ref-link" href="/applications">
              All software projects →
            </Link>
          </div>
          <div className="home-ref-feature home-ref-feature-tuno">
            <div className="home-ref-feature-copy">
              <div className="home-ref-feature-title">
                <Image
                  className="home-ref-tuno-icon"
                  src="/images/projects/tuno-icon.png"
                  alt=""
                  width={64}
                  height={64}
                />
                <div>
                  <p className="home-ref-eyebrow">Guitar tuner</p>
                  <h3>{featured.title}</h3>
                </div>
              </div>
              <p>See your guitar’s pitch as you play. Tuno works offline, too.</p>
              <Link className="ui-button" href={`/work/${featured.slug}`}>
                Explore {featured.title} →
              </Link>
            </div>
            <div className="home-ref-tuno-banner">
              <Image
                src={featured.image}
                alt=""
                sizes="(max-width: 767px) 100vw, 55vw"
              />
            </div>
          </div>
        </section>
        <section className="home-ref-about">
          <div className="home-ref-about-image">
            <Image
              src={portrait}
              alt="Portrait of Kshitij Adhikaree"
              fill
              sizes="(max-width: 767px) 100vw, 40vw"
            />
          </div>
          <div>
            <h2>A little about me</h2>
            <p>
              My photos range from mountain mornings to city streets. I also enjoy building apps for
              everyday things, like keeping track of Nepali dates with Patro.
            </p>
            <Link href="/about" className="home-ref-link">
              More about me →
            </Link>
          </div>
        </section>
        <section className="home-ref-contact">
          <h2>Have a project in mind?</h2>
          <button
            className="ui-button"
            onClick={() => window.dispatchEvent(new Event("portfolio:contact"))}
          >
            Get in touch
          </button>
        </section>
      </div>
      {photo && (
        <PhotoViewer
          image={photo.image}
          title={photo.alt}
          alt={photo.alt}
          onClose={close}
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
