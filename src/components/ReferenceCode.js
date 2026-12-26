import { useState } from "react";
import Head from "next/head";
import Image from "next/image";
import Link from "next/link";
import { work } from "@/data/work";

const projects = work.filter(item => item.discipline === "Applications" && item.status === "published");
const inCategory = (item, key) => (item.categories ?? ["websites"]).includes(key);
const tabs = [["all", "All Projects"], ["websites", "Websites"], ["apps", "Apps"], ["games", "Games"]];

function BrowserFrame({ item }) {
  return <Link href={`/work/${item.slug}`} className="code-ref-browser"><div className="code-ref-browser-bar"><span aria-hidden="true">● ● ●</span><span className="code-ref-address">{item.externalUrl ? new URL(item.externalUrl).hostname : item.title}</span><span>{item.year}</span></div><div className="code-ref-browser-image"><Image src={item.image} alt={`${item.title} preview`} sizes="(max-width: 767px) 100vw, 60vw"/></div></Link>;
}

function Project({ item, index, featured, reverse }) {
  return <article className={`code-ref-project ${reverse ? "is-reversed" : ""} ${featured ? "is-featured" : "is-supporting"}`}><div className="code-ref-media"><BrowserFrame item={item}/></div><div className="code-ref-copy"><p className="home-ref-eyebrow">{String(index + 1).padStart(2,"0")} · {item.type}{item.year && ` · ${item.year}`}</p><h3>{item.title}</h3><p>{item.description}</p><dl>{item.role && <div><dt>ROLE</dt><dd>{item.role}</dd></div>}{item.tools.length > 0 && <div><dt>TOOLS</dt><dd>{item.tools.join(" · ")}</dd></div>}</dl><div className="code-ref-actions"><Link className="ui-button" href={`/work/${item.slug}`}>View project details →</Link>{item.externalUrl && <a className="home-ref-link" href={item.externalUrl} target="_blank" rel="noreferrer">Open project ↗</a>}</div></div></article>;
}

export default function ReferenceCode() {
  const [filter, setFilter] = useState("all");
  const displayed = filter === "all" ? projects : projects.filter(item => inCategory(item, filter));
  return <><Head><title>Code</title><meta name="description" content="Digital products and applications by Kshitij Adhikaree."/></Head><div className="code-ref-page"><header className="code-ref-intro"><p className="home-ref-eyebrow">WEBSITES · APPS · GAMES</p><h1>Things I’ve built.</h1><p>Digital experiences and interactive experiments, designed and built with curiosity.</p><div className="code-ref-filter-row"><div className="code-ref-filters" aria-label="Filter software projects by category">{tabs.map(([key,label]) => { const count = key === "all" ? projects.length : projects.filter(item => inCategory(item, key)).length; return <button key={key} onClick={() => setFilter(key)} aria-pressed={filter === key}>{label} <span>{count}</span></button>; })}</div><span className="code-ref-count">SHOWING {displayed.length} {displayed.length === 1 ? "WORK" : "WORKS"}</span></div></header><section className="code-ref-section"><div className="code-ref-section-heading"><div><p className="home-ref-eyebrow">{filter === "all" ? "CURATED SELECTION" : "PROJECT ARCHIVE"}</p><h2>{filter === "all" ? "Featured Projects" : tabs.find(([id]) => id === filter)[1]}</h2></div><span className="code-ref-count">{displayed.length} PROJECTS</span></div>{displayed.length ? displayed.map((item,index) => <Project key={item.slug} item={item} index={index} featured={index < 2} reverse={index === 1}/>) : <div className="code-ref-empty"><p className="home-ref-eyebrow">GAMES &amp; INTERACTIVE WORLDS</p><h3>Games</h3><p>No published games to show yet.</p></div>}</section><section className="code-ref-contact"><div><p className="home-ref-eyebrow">INQUIRIES &amp; COLLABORATION</p><h2>Have a project in mind?</h2><p>Let’s make the next useful thing together.</p></div><button className="ui-button" onClick={() => window.dispatchEvent(new Event("portfolio:contact"))}>Get in touch</button></section></div></>;
}
