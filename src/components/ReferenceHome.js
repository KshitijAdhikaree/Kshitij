import { useCallback, useEffect, useRef, useState } from "react";
import { FiMaximize, FiMinimize, FiPause, FiPlay, FiVolume2, FiVolumeX } from "react-icons/fi";
import Head from "next/head";
import Image from "next/image";
import Link from "next/link";
import { Dialog } from "@/components/PortfolioUI";
import { photoGallery } from "@/data/photography";
import { longFormVideos, shortVideos } from "@/data/videography";
import { siteContent } from "@/data/siteContent";
import { work } from "@/data/work";
import portrait from "../../public/images/profile/profile1.png";

const slides = photoGallery.filter(
  (item) => item.image.width > item.image.height && !["03", "04", "07", "08"].includes(item.id),
);
const featured = work.find((item) => item.slug === "tuno");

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
        <title>Home</title>
        <meta name="description" content={siteContent.identity.intro} />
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
            <p className="home-ref-eyebrow">KATHMANDU · VISUAL JOURNAL &amp; SOFTWARE STUDIO</p>
            <h1>I create visual stories and build digital products.</h1>
            <p>{siteContent.identity.intro}</p>
            <div className="home-ref-hero-actions">
              <button onClick={() => scrollTo("explore")}>Explore my work ↓</button>
              <button onClick={() => scrollTo("featured-apps")}>Discover my apps →</button>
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
              aria-label="Featured photograph rotation"
            >
              {slides.map((item, index) => (
                <button
                  key={item.id}
                  onClick={() => setSlide(index)}
                  aria-label={`Show ${item.title}`}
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
            <div>
              <p className="home-ref-eyebrow">EXPLORE ARCHIVE</p>
              <h2>Curated by medium</h2>
            </div>
            <div className="home-ref-tabs" aria-label="Explore content by category">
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
                  <button key={item.id} className="home-ref-photo" onClick={() => setPhoto(item)}>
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
              {[longFormVideos[0], shortVideos[0]].map((video, index) => (
                <Link key={video.videoId} href="/videography" className="home-ref-video">
                  <span className="home-ref-image">
                    <Image
                      src={`https://i.ytimg.com/vi/${video.videoId}/hqdefault.jpg`}
                      alt={index ? "Short film preview" : "Featured film preview"}
                      fill
                      unoptimized
                      sizes="(max-width: 767px) 100vw, 60vw"
                    />
                  </span>
                  <strong>{index ? "Short film" : "Featured film"}</strong>
                </Link>
              ))}
            </div>
          )}
          {tab === "apps" && (
            <Link href={`/work/${featured.slug}`} className="home-ref-app-preview">
              <span className="home-ref-image">
                <Image
                  src={featured.image}
                  alt={`${featured.title} preview`}
                  fill
                  sizes="(max-width: 767px) 100vw, 60vw"
                />
              </span>
              <span className="home-ref-app-preview-copy">
                <span className="home-ref-eyebrow">
                  {featured.type}
                  {featured.year && ` · ${featured.year}`}
                </span>
                <strong>{featured.title}</strong>
                <span>{featured.description}</span>
                <span className="home-ref-link">View project details →</span>
              </span>
            </Link>
          )}
        </section>
        <section id="featured-apps" className="home-ref-section">
          <div className="home-ref-heading home-ref-heading-border">
            <div>
              <p className="home-ref-eyebrow">SOFTWARE STUDIO</p>
              <h2>Featured applications</h2>
            </div>
            <Link className="home-ref-link" href="/applications">
              All apps &amp; websites →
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
                  <p className="home-ref-eyebrow">GUITAR TUNER APP</p>
                  <h3>{featured.title}</h3>
                </div>
              </div>
              <p>{featured.description}</p>
              <Link className="ui-button" href={`/work/${featured.slug}`}>
                View project details →
              </Link>
            </div>
            <div className="home-ref-tuno-banner">
              <Image
                src={featured.image}
                alt="Tuno guitar tuner app banner"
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
            <p className="home-ref-eyebrow">ABOUT · KATHMANDU, NEPAL</p>
            <h2>Where visual storytelling meets independent software.</h2>
            <p>{siteContent.biography}</p>
            <Link href="/about" className="home-ref-link">
              Read more about my practice →
            </Link>
          </div>
        </section>
        <section className="home-ref-contact">
          <div>
            <p className="home-ref-eyebrow">COLLABORATION</p>
            <h2>Let’s create something enduring.</h2>
          </div>
          <button
            className="ui-button"
            onClick={() => window.dispatchEvent(new Event("portfolio:contact"))}
          >
            Start a conversation
          </button>
        </section>
      </div>
      {photo && (
        <PhotoViewer
          image={photo.image}
          title={photo.title}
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
import PhotoViewer from "@/components/PhotoViewer";
