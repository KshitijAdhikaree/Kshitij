import { useCallback, useState } from "react";
import Head from "next/head";
import Image from "next/image";
import Link from "next/link";
import { Dialog } from "@/components/PortfolioUI";
import { work } from "@/data/work";
import TestingAccess from "@/components/TestingAccess";

export default function ReferenceDetail({ item }) {
  const [selected, setSelected] = useState(null);
  const close = useCallback(() => setSelected(null), []);
  if (!item) return null;
  const related = work.filter(
    (project) => project.status === "published" && project.slug !== item.slug,
  );
  return (
    <>
      <Head>
        <title>{`${item.title} — Kshitij Adhikaree`}</title>
        <meta name="description" content={item.description} />
      </Head>
      <div
        className={`detail-ref-page detail-ref-page-${item.slug} ${["tuno", "khelna-jaam", "patro"].includes(item.slug) ? "detail-ref-page-tuno" : ""}`}
      >
        <Link className="detail-ref-back" href="/applications">
          ← Back to Projects
        </Link>
        <section className="detail-ref-hero">
          <div className="detail-ref-hero-copy">
            <div className="detail-ref-title">
              {item.icon ? (
                <Image
                  className="detail-ref-app-icon"
                  src={item.icon}
                  alt=""
                  width={80}
                  height={80}
                />
              ) : (
                <span className="detail-ref-icon" aria-hidden="true">
                  ✦
                </span>
              )}
              <div>
                <p className="home-ref-eyebrow">
                  {item.discipline} · {item.type}
                  {item.year && ` · ${item.year}`}
                </p>
                <h1>{item.title}</h1>
              </div>
            </div>
            <button
              className="detail-ref-stage detail-ref-stage-mobile"
              onClick={() => setSelected(item.image)}
              aria-label={`View ${item.title} preview larger`}
            >
              <span
                className="detail-ref-preview"
                style={{
                  aspectRatio: `${item.image.width} / ${item.image.height}`,
                }}
              >
                <Image
                  src={item.image}
                  alt={`${item.title} preview`}
                  fill
                  sizes="100vw"
                />
              </span>
            </button>
            <p>{item.description}</p>
            <div className="detail-ref-actions">
              {item.externalUrl && (
                <a
                  className="ui-button"
                  href={item.externalUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  {item.slug === "khelna-jaam"
                    ? "Visit website ↗"
                    : "Open project ↗"}
                </a>
              )}
              {(item.challenge || item.process) && (
                <a className="visual-ref-secondary" href="#project-story">
                  Explore the project ↓
                </a>
              )}
            </div>
          </div>
          <button
            className="detail-ref-stage detail-ref-stage-desktop"
            onClick={() => setSelected(item.image)}
            aria-label={`View ${item.title} preview larger`}
          >
            <span
              className="detail-ref-preview"
              style={{
                aspectRatio: `${item.image.width} / ${item.image.height}`,
              }}
            >
              <Image
                src={item.image}
                alt={`${item.title} preview`}
                fill
                priority
                sizes="(max-width:767px) 100vw, 50vw"
              />
            </span>
          </button>
        </section>
        <section className="detail-ref-facts">
          <div>
            <span>PROJECT</span>
            <strong>{item.type}</strong>
          </div>
          {item.year && (
            <div>
              <span>YEAR</span>
              <strong>{item.year}</strong>
            </div>
          )}
          {item.role && (
            <div>
              <span>MY ROLE</span>
              <strong>{item.role}</strong>
            </div>
          )}
        </section>
        <section className="detail-ref-section">
          <div className="detail-ref-heading">
            <div>
              <p className="home-ref-eyebrow">INTERFACE PREVIEW</p>
              <h2>Project gallery</h2>
            </div>
            <span>SELECT AN IMAGE TO EXPAND</span>
          </div>
          <div className="detail-ref-gallery">
            {item.gallery.map((image, index) => (
              <figure key={index}>
                <button
                  onClick={() => setSelected(image)}
                  aria-label={`View ${item.title} image ${index + 1} larger`}
                >
                  <span
                    className="detail-ref-gallery-image"
                    style={{ aspectRatio: `${image.width} / ${image.height}` }}
                  >
                    <Image
                      src={image}
                      alt={`${item.title} project image ${index + 1}`}
                      fill
                      sizes="(max-width:767px) 100vw, 50vw"
                    />
                  </span>
                </button>
                <figcaption>
                  {item.title} · {String(index + 1).padStart(2, "0")}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
        {(item.challenge || item.process) && (
          <section id="project-story" className="detail-ref-story">
            <div>
              <p className="home-ref-eyebrow">THE IDEA BEHIND THE PROJECT</p>
              <h2>Thoughtfully made, with purpose.</h2>
              <p>{item.challenge}</p>
              <p>{item.process}</p>
            </div>
            <div className="detail-ref-story-image">
              <Image
                src={item.image}
                alt={`${item.title} project`}
                fill
                sizes="(max-width:767px) 100vw, 50vw"
              />
            </div>
          </section>
        )}
        {(item.challenge || item.process || item.outcome) && (
          <section className="detail-ref-section">
            <div className="detail-ref-heading">
              <div>
                <p className="home-ref-eyebrow">CRAFT &amp; APPROACH</p>
                <h2>Design &amp; development</h2>
              </div>
            </div>
            <div className="detail-ref-contributions">
              <article>
                <p className="home-ref-eyebrow">01 · CHALLENGE</p>
                <h3>The brief</h3>
                <p>{item.challenge}</p>
              </article>
              <article>
                <p className="home-ref-eyebrow">02 · PROCESS</p>
                <h3>The work</h3>
                <p>{item.process}</p>
              </article>
              <article>
                <p className="home-ref-eyebrow">03 · OUTCOME</p>
                <h3>The result</h3>
                <p>{item.outcome}</p>
              </article>
            </div>
          </section>
        )}
        <TestingAccess
          testingAccess={item.testingAccess}
          playStoreUrl={item.playStoreUrl}
        />
        <section className="detail-ref-cta">
          <div>
            <p className="home-ref-eyebrow">EXPLORE THE PROJECT</p>
            <h2>See it in action.</h2>
            {item.tools.length > 0 && <p>{item.tools.join(" · ")}</p>}
          </div>
          {item.externalUrl && (
            <a
              className="ui-button"
              href={item.externalUrl}
              target="_blank"
              rel="noreferrer"
            >
              {item.slug === "khelna-jaam"
                ? "Visit website ↗"
                : "Open project ↗"}
            </a>
          )}
        </section>
        <section className="detail-ref-section">
          <div className="detail-ref-heading">
            <h2>More software projects</h2>
            <Link href="/applications" className="home-ref-link">
              Explore all projects →
            </Link>
          </div>
          <div className="detail-ref-related">
            {related.map((project) => (
              <Link
                key={project.slug}
                href={`/work/${project.slug}`}
                className="detail-ref-related-card"
              >
                <span>
                  <Image src={project.image} alt="" fill sizes="112px" />
                </span>
                <div>
                  <p className="home-ref-eyebrow">
                    {project.type}
                    {project.year && ` · ${project.year}`}
                  </p>
                  <strong>{project.title}</strong>
                  <p>{project.description}</p>
                </div>
                <b aria-hidden="true">↗</b>
              </Link>
            ))}
          </div>
        </section>
      </div>
      {selected && (
        <PhotoViewer
          image={selected}
          title={`${item.title} preview`}
          onClose={close}
        />
      )}
    </>
  );
}
import PhotoViewer from "@/components/PhotoViewer";
