import Head from "next/head";
import Image from "next/image";
import Link from "next/link";
import { siteContent } from "@/data/siteContent";
import { photoGallery } from "@/data/photography";
import { work } from "@/data/work";
import portrait from "../../public/images/profile/profile1.png";

const published = work.filter(item => item.status === "published");
const selected = [published.find(item => item.slug === "khelna-jaam"), ...published.filter(item => item.slug !== "khelna-jaam")];
const tools = [...new Set(published.flatMap(item => item.tools))];
const contact = () => window.dispatchEvent(new Event("portfolio:contact"));

function SectionHeading({ eyebrow, title, action }) {
  return <div className="about-ref-heading"><div><p className="home-ref-eyebrow">{eyebrow}</p><h2>{title}</h2></div>{action}</div>;
}

function Photo({ image, alt, className = "" }) {
  return <div className={`about-ref-image ${className}`}><Image src={image} alt={alt} fill sizes="(max-width:767px) 100vw, 55vw" /></div>;
}

export default function ReferenceAbout() {
  return <><Head><title>About — Kshitij Adhikaree</title><meta name="description" content={siteContent.biography} /></Head><div className="about-ref-page">
    <section className="about-ref-hero"><div className="about-ref-intro"><p className="home-ref-eyebrow">KATHMANDU, NEPAL · DEVELOPER &amp; VISUAL CREATOR</p><h1>Hey, I’m Kshitij.</h1><Photo image={portrait} alt="Portrait of Kshitij Adhikaree" className="about-ref-portrait-mobile"/><p className="about-ref-lead">I’m a developer and visual storyteller who enjoys creating things for the digital world.</p><div className="about-ref-actions"><button className="ui-button" onClick={contact}>Get in touch</button><a className="about-ref-outline" href="#my-story">Read my story ↓</a><a className="home-ref-link" href="/Resume.pdf" target="_blank" rel="noreferrer">View résumé ↗</a></div></div><Photo image={portrait} alt="Portrait of Kshitij Adhikaree" className="about-ref-portrait"/></section>
    <section id="my-story" className="about-ref-story"><div><p className="home-ref-eyebrow">BACKGROUND · STORY</p><h2>Rooted in code, drawn to craft.</h2><Photo image={photoGallery[0].image} alt={photoGallery[0].title}/></div><div className="about-ref-story-copy"><p>{siteContent.biography}</p><p>{siteContent.identity.intro}</p><div className="about-ref-facts"><div><span>BASED IN</span><strong>{siteContent.identity.location}</strong></div><div><span>PRACTICE</span><strong>Code · Image · Motion</strong></div><div><span>FOCUS</span><strong>Digital experiences</strong></div></div></div></section>
    <section className="about-ref-section"><SectionHeading eyebrow="DUAL PRACTICE" title="Two sides of what I create"/><article className="about-ref-practice"><div><p className="home-ref-eyebrow">01 · SOFTWARE &amp; TECHNOLOGY</p><h3>Digital products &amp; interactive web</h3><p>{siteContent.services[0].text}</p><div className="about-ref-rule"><span>DISCIPLINES</span><span>Web · Interactive</span></div><Link className="visual-ref-secondary" href="/applications">Explore Projects →</Link></div><Link href="/applications" aria-label="Explore software projects"><Photo image={published[0].image} alt={`${published[0].title} preview`} className="about-ref-project-image"/></Link></article><article className="about-ref-practice about-ref-practice-dark"><div className="about-ref-photo-collage"><Photo image={photoGallery[0].image} alt={photoGallery[0].title}/><div><Photo image={photoGallery[1].image} alt={photoGallery[1].title}/><Photo image={photoGallery[2].image} alt={photoGallery[2].title}/></div></div><div><p className="home-ref-eyebrow">02 · VISUAL CREATIVITY</p><h3>Photography, filmmaking &amp; visual stories</h3><p>{siteContent.services[2].text}</p><div className="about-ref-rule"><span>MEDIUMS</span><span>Photography · Film</span></div><div className="about-ref-actions"><Link className="about-ref-dark-button" href="/visuals">Explore Visuals →</Link><Link className="about-ref-dark-link" href="/photography">Photography Gallery ↗</Link></div></div></article></section>
    <section className="about-ref-section"><SectionHeading eyebrow="TECHNICAL STACK" title="What I work with"/><div className="about-ref-tools"><p className="home-ref-eyebrow">TOOLS USED IN SELECTED PROJECTS</p><div>{tools.map(tool => <span key={tool}>{tool}</span>)}</div></div></section>
    <section className="about-ref-section"><SectionHeading eyebrow="SELECTED WORK" title="Recent builds & experiments" action={<Link className="home-ref-link" href="/applications">Explore all projects →</Link>}/><div className="about-ref-work">{selected.slice(0, -1).map(item => <article key={item.slug}><Link href={`/work/${item.slug}`}><Photo image={item.image} alt={`${item.title} preview`}/></Link><p className="home-ref-eyebrow">{item.type}{item.year && ` · ${item.year}`}</p><h3>{item.title}</h3><p>{item.description}</p></article>)}</div></section>
    <section className="about-ref-section"><SectionHeading eyebrow="CURIOSITY & EXPLORATION" title="What keeps me curious"/><div className="about-ref-curious"><div className="about-ref-curious-images"><Photo image={photoGallery[3].image} alt={photoGallery[3].title}/><Photo image={photoGallery[4].image} alt={photoGallery[4].title}/></div><div>{siteContent.services.map(service => <article key={service.number}><h3>{service.title}</h3><p>{service.text}</p></article>)}</div></div></section>
    <section className="about-ref-philosophy"><p className="home-ref-eyebrow">HOW I APPROACH MAKING</p><blockquote>“{siteContent.biography}”</blockquote><span>KSHITIJ ADHIKAREE · KATHMANDU</span></section>
    <section className="about-ref-contact"><div><p className="home-ref-eyebrow">CONNECT</p><h2>Have something interesting in mind?</h2><p>Let’s make something meaningful together.</p><div className="about-ref-actions"><button className="ui-button" onClick={contact}>Get in touch</button><a className="about-ref-outline" href={`mailto:${siteContent.contact.email}`}>{siteContent.contact.email}</a></div></div><div className="about-ref-social">{siteContent.social.map(item => <a key={item.label} href={item.href} target="_blank" rel="noreferrer">{item.label}</a>)}</div></section>
  </div></>;
}
