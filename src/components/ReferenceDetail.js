import { useCallback, useState } from "react";
import Head from "next/head";
import Image from "next/image";
import Link from "next/link";
import PhotoViewer from "@/components/PhotoViewer";
import TestingAccess from "@/components/TestingAccess";
import { siteContent } from "@/data/siteContent";
import { work } from "@/data/work";

export default function ReferenceDetail({ item }) {
  const [selected, setSelected] = useState(null);
  const close = useCallback(() => setSelected(null), []);
  if (!item) return null;
  const hasStory = item.challenge || item.process || item.outcome;
  const related = work.filter(
    (project) => project.status === "published" && project.slug !== item.slug,
  );
  return (
    <>
      <Head>
        <title>{`${item.title} | ${siteContent.identity.name}`}</title>
        <meta name="description" content={item.description} />
      </Head>
      <div
        className={`detail-ref-page detail-ref-page-${item.slug} ${item.categories?.includes("apps") ? "detail-ref-page-tuno" : ""}`}
      >
        <Link className="detail-ref-back" href="/applications">
          ← Back to projects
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
                <p className="home-ref-eyebrow">{item.type}</p>
                <h1>{item.title}</h1>
              </div>
            </div>
            <button
              className="detail-ref-stage detail-ref-stage-mobile"
              onClick={() => setSelected(item.image)}
              aria-label={`Open the ${item.title} preview`}
            >
              <span
                className="detail-ref-preview"
                style={{
                  aspectRatio: `${item.image.width} / ${item.image.height}`,
                }}
              >
                <Image
                  src={item.image}
                  alt=""
                  fill
                  sizes="100vw"
                />
              </span>
            </button>
            <p>{item.description}</p>
            {(item.externalUrl || hasStory) && (
              <div className="detail-ref-actions">
                {item.externalUrl && (
                  <a className="ui-button" href={item.externalUrl} target="_blank" rel="noreferrer">
                    Visit the website ↗
                  </a>
                )}
                {hasStory && (
                  <a className="visual-ref-secondary" href="#project-story">
                    Read the project story ↓
                  </a>
                )}
              </div>
            )}
          </div>
          <button
            className="detail-ref-stage detail-ref-stage-desktop"
            onClick={() => setSelected(item.image)}
            aria-label={`Open the ${item.title} preview`}
          >
            <span
              className="detail-ref-preview"
              style={{
                aspectRatio: `${item.image.width} / ${item.image.height}`,
              }}
            >
              <Image
                src={item.image}
                alt=""
                fill
                priority
                sizes="(max-width:767px) 100vw, 50vw"
              />
            </span>
          </button>
        </section>
        {(item.year || item.role || item.tools.length > 0) && (
          <div className="detail-ref-facts">
            {item.year && (
              <div>
                <span>Year</span>
                <strong>{item.year}</strong>
              </div>
            )}
            {item.role && (
              <div>
                <span>What I did</span>
                <strong>{item.role}</strong>
              </div>
            )}
            {item.tools.length > 0 && (
              <div>
                <span>Tools I used</span>
                <strong>{item.tools.join(", ")}</strong>
              </div>
            )}
          </div>
        )}
        <section className="detail-ref-section">
          <div className="detail-ref-heading">
            <h2>A closer look</h2>
          </div>
          <div className="detail-ref-gallery">
            {item.gallery.map((image, index) => (
              <figure key={index}>
                <button
                  onClick={() => setSelected(image)}
                  aria-label={`Open gallery image ${index + 1} of ${item.gallery.length}`}
                >
                  <span
                    className="detail-ref-gallery-image"
                    style={{ aspectRatio: `${image.width} / ${image.height}` }}
                  >
                    <Image
                      src={image}
                      alt=""
                      fill
                      sizes="(max-width:767px) 100vw, 50vw"
                    />
                  </span>
                </button>
                {item.gallery.length > 1 && <figcaption>Image {index + 1} of {item.gallery.length}</figcaption>}
              </figure>
            ))}
          </div>
        </section>
        {hasStory && (
          <section id="project-story" className="detail-ref-story">
            <div>
              <h2>The story behind the project</h2>
              {item.challenge && <p>{item.challenge}</p>}
              {item.process && <p>{item.process}</p>}
              {item.outcome && <p>{item.outcome}</p>}
            </div>
            <div className="detail-ref-story-image">
              <Image
                src={item.image}
                alt=""
                fill
                sizes="(max-width:767px) 100vw, 50vw"
              />
            </div>
          </section>
        )}
        <TestingAccess
          projectName={item.title}
          testingAccess={item.testingAccess}
          playStoreUrl={item.playStoreUrl}
        />
        <section className="detail-ref-section">
          <div className="detail-ref-heading">
            <h2>More projects I’ve worked on</h2>
            <Link href="/applications" className="home-ref-link">
              See all projects →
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
          unoptimized
        />
      )}
    </>
  );
}
