import { useCallback, useEffect, useState } from "react";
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

export default function ReferenceHome() {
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
        <title>Kshitij Adhikaree — Creative developer + visual storyteller</title>
        <meta name="description" content={siteContent.identity.intro} />
      </Head>
      <section className="home-ref-hero" aria-label="Featured photography">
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
        <div className="home-ref-shade" />
        <div className="home-ref-hero-inner">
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
            <button
              className="home-ref-play-toggle"
              type="button"
              onClick={() => setPlaying((value) => !value)}
              aria-label={playing ? "Pause slideshow" : "Play slideshow"}
            >
              {playing ? (
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M8 5h3v14H8zM14 5h3v14h-3z" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M8 5.5v13l10-6.5z" />
                </svg>
              )}
            </button>
            <div className="home-ref-indicators" aria-label="Featured photograph rotation">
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
