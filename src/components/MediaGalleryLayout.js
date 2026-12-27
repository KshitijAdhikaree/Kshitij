import Head from "next/head";
import Link from "next/link";
import { siteContent } from "@/data/siteContent";

export default function MediaGalleryLayout({ title, description, intro, channel, children }) {
  return (
    <>
      <Head>
        <title>{`${title} | ${siteContent.identity.name}`}</title>
        <meta name="description" content={description} />
      </Head>
      <div className="gallery-ref-page">
        <Link className="detail-ref-back" href="/visuals">
          ← Back to Visuals
        </Link>
        <header className="gallery-ref-header">
          <div>
            <h1>{title}</h1>
            <p>{intro}</p>
          </div>
          <div className="gallery-ref-meta">
            <a className="home-ref-link" href={channel.href} target="_blank" rel="noreferrer">
              {channel.label} ↗
            </a>
          </div>
        </header>
        {children}
        <section className="gallery-ref-closing">
          <div>
            <h2>Want to plan a shoot?</h2>
            <p>Tell me a little about what you’re planning.</p>
          </div>
          <div>
            <Link href="/visuals" className="about-ref-outline">
              ← Back to Visuals
            </Link>
            <button
              className="ui-button"
              onClick={() => window.dispatchEvent(new Event("portfolio:contact"))}
            >
              Get in touch
            </button>
          </div>
        </section>
      </div>
    </>
  );
}
