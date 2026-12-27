import { useState } from "react";
import Head from "next/head";
import Image from "next/image";
import Link from "next/link";
import { siteContent } from "@/data/siteContent";
import { work } from "@/data/work";

const projects = work.filter((item) => item.discipline === "Applications" && item.status === "published");
const inCategory = (item, key) => (item.categories ?? ["websites"]).includes(key);
const tabs = [
  ["all", "All"],
  ["websites", "Websites"],
  ["apps", "Apps"],
  ["games", "Games"],
];

const projectDescriptions = {
  "horizon-tech-global": "This site brings Horizon Tech Global’s development, design, and SEO services together so visitors can see where the team can help.",
  "khelna-jaam": "Looking for somewhere to play? KhelnaJaam helps you find nearby sports venues, book a spot, and get players together.",
  patro: "Check Nepali and Gregorian dates side by side, convert between them, and see which festivals are coming up.",
  tuno: "Tuno shows your guitar’s pitch as you play. It works offline, so you can tune up wherever you practice.",
  "shadow-swap": "A fantasy game I built. The preview gives you a look at its world of floating ruins and glowing portals.",
  "vertex-treks": "I built this site so visitors can browse Himalayan treks and start planning a trip with Vertex Treks.",
  composia: "I made Composia to help people practice framing photos and videos. It also gives you a place to explore cinematography and learn how to edit a shot.",
  teamup: "Put together teams for a pickup game, draw names at random, or balance the sides. You can save and share lineups, and the app works offline.",
};

function BrowserFrame({ item }) {
  return (
    <Link href={`/work/${item.slug}`} className="code-ref-browser" aria-label={`View the ${item.title} project`}>
      <div className="code-ref-browser-bar">
        <span aria-hidden="true">● ● ●</span>
        <span className="code-ref-address">{item.externalUrl ? new URL(item.externalUrl).hostname : item.title}</span>
        <span>{item.year}</span>
      </div>
      <div className="code-ref-browser-image">
        <Image src={item.image} alt="" sizes="(max-width: 767px) 100vw, 60vw" />
      </div>
    </Link>
  );
}

function Project({ item, featured, reverse }) {
  return (
    <article className={`code-ref-project ${reverse ? "is-reversed" : ""} ${featured ? "is-featured" : "is-supporting"}`}>
      <div className="code-ref-media">
        <BrowserFrame item={item} />
      </div>
      <div className="code-ref-copy">
        <p className="home-ref-eyebrow">{item.type}</p>
        <h3>{item.title}</h3>
        <p>{projectDescriptions[item.slug] ?? item.description}</p>
        {(item.role || item.tools.length > 0) && (
          <dl>
            {item.role && <div><dt>What I did</dt><dd>{item.role}</dd></div>}
            {item.tools.length > 0 && <div><dt>Tools I used</dt><dd>{item.tools.join(", ")}</dd></div>}
          </dl>
        )}
        <div className="code-ref-actions">
          <Link className="ui-button" href={`/work/${item.slug}`}>About {item.title} →</Link>
          {item.externalUrl && (
            <a
              className="home-ref-link"
              href={item.externalUrl}
              target="_blank"
              rel="noreferrer"
              aria-label={`Visit the website for ${item.title}`}
            >
              Visit the website ↗
            </a>
          )}
        </div>
      </div>
    </article>
  );
}

export default function ReferenceCode() {
  const [filter, setFilter] = useState("all");
  const displayed = filter === "all" ? projects : projects.filter((item) => inCategory(item, filter));
  const sectionTitle = filter === "all" ? "All projects" : tabs.find(([id]) => id === filter)[1];

  return (
    <>
      <Head>
        <title>{`Applications | ${siteContent.identity.name}`}</title>
        <meta
          name="description"
          content="Explore websites, apps, and games by Kshitij Adhikaree, including a Nepali calendar, an offline guitar tuner, and tools for organizing sports teams."
        />
      </Head>
      <div className="code-ref-page">
        <header className="code-ref-intro">
          <h1>Things I’ve built</h1>
          <p>
            Here are the websites, apps, and games I’ve made, from a Nepali calendar to an app for
            putting together sports teams.
          </p>
          <div className="code-ref-filter-row">
            <div className="code-ref-filters" role="group" aria-label="Filter projects by type">
              {tabs.map(([key, label]) => {
                const count = key === "all" ? projects.length : projects.filter((item) => inCategory(item, key)).length;
                return (
                  <button key={key} onClick={() => setFilter(key)} aria-pressed={filter === key}>
                    {label} <span>{count}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </header>
        <section className="code-ref-section">
          <div className="code-ref-section-heading">
            <h2>{sectionTitle}</h2>
          </div>
          {displayed.length ? (
            displayed.map((item, index) => (
              <Project key={item.slug} item={item} featured={index < 2} reverse={index === 1} />
            ))
          ) : (
            <div className="code-ref-empty">
              <p>I haven’t shared any projects in this section yet.</p>
            </div>
          )}
        </section>
        <section className="code-ref-contact">
          <div>
            <h2>Have a project in mind?</h2>
            <p>Tell me what you’re building and where you could use a hand.</p>
          </div>
          <button className="ui-button" onClick={() => window.dispatchEvent(new Event("portfolio:contact"))}>
            Get in touch
          </button>
        </section>
      </div>
    </>
  );
}
