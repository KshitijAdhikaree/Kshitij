import Head from "next/head";
import Image from "next/image";
import Link from "next/link";
import {
  SiBootstrap, SiCss, SiDotnet, SiExpress, SiFramer, SiGit, SiGithub, SiGitlab, SiHtml5,
  SiJavascript, SiMongodb, SiNextdotjs, SiNginx, SiNodedotjs, SiPostgresql, SiPostman,
  SiPython, SiReact, SiRedux, SiSwagger, SiTailwindcss, SiUnity, SiVercel,
} from "react-icons/si";
import { TbBrandReactNative, TbMasksTheater, TbServer2, TbSql } from "react-icons/tb";
import { siteContent } from "@/data/siteContent";
import { photoGallery } from "@/data/photography";
import { work } from "@/data/work";
import portrait from "../../public/images/profile/profile1.png";

const published = work.filter((item) => item.status === "published");
const featuredWebsite = published.find((item) => item.type === "Website");
const selected = [
  { slug: "patro", description: "I built Patro to make it easier to check Nepali and Gregorian dates in one place, along with festivals." },
  { slug: "tuno", description: "Tuno shows your guitar’s pitch as you play. It works offline, so you can tune wherever you practice." },
  { slug: "composia", description: "Composia is a place to practice framing a shot and try out ideas for photos and videos." },
].flatMap(({ slug, description }) =>
  published.filter((item) => item.slug === slug).map((item) => ({ ...item, description })),
);
const tools = [
  ["HTML", SiHtml5, "#e34f26", "dark"],
  ["CSS", SiCss, "#663399", "light"],
  ["JavaScript", SiJavascript, "#f7df1e", "dark"],
  ["React", SiReact, "#61dafb", "dark"],
  ["Next.js", SiNextdotjs, "#000000", "light"],
  ["Redux", SiRedux, "#764abc", "light"],
  ["Tailwind CSS", SiTailwindcss, "#06b6d4", "dark"],
  ["Bootstrap", SiBootstrap, "#7952b3", "light"],
  ["Framer Motion", SiFramer, "#0055ff", "light"],
  [".NET (ASP.NET Core and MVC)", SiDotnet, "#512bd4", "light"],
  ["Node.js", SiNodedotjs, "#5fa04e", "dark"],
  ["Express.js", SiExpress, "#000000", "light"],
  ["SQL Server", TbSql, "#cc2927", "light"],
  ["PostgreSQL", SiPostgresql, "#4169e1", "light"],
  ["MongoDB", SiMongodb, "#47a248", "dark"],
  ["React Native", TbBrandReactNative, "#61dafb", "dark"],
  ["Unity", SiUnity, "#ffffff", "dark"],
  ["Python", SiPython, "#3776ab", "light"],
  ["Git", SiGit, "#f05032", "dark"],
  ["GitHub", SiGithub, "#181717", "light"],
  ["GitLab", SiGitlab, "#fc6d26", "dark"],
  ["Postman", SiPostman, "#ff6c37", "dark"],
  ["Swagger", SiSwagger, "#85ea2d", "dark"],
  ["Playwright", TbMasksTheater, "#2ead33", "dark"],
  ["Vercel", SiVercel, "#000000", "light"],
  ["NGINX", SiNginx, "#009639", "dark"],
  ["IIS", TbServer2, "#0078d4"],
];
const contact = () => window.dispatchEvent(new Event("portfolio:contact"));

function SectionHeading({ title, action }) {
  return (
    <div className="about-ref-heading">
      <h2>{title}</h2>
      {action}
    </div>
  );
}

function Photo({ image, alt, className = "" }) {
  return (
    <div className={`about-ref-image ${className}`}>
      <Image src={image} alt={alt} fill sizes="(max-width: 767px) 100vw, 55vw" />
    </div>
  );
}

export default function ReferenceAbout() {
  return (
    <>
      <Head>
        <title>About</title>
        <meta
          name="description"
          content="Get to know Kshitij Adhikaree, a developer in Kathmandu who builds apps and websites, takes photos, and makes films."
        />
      </Head>
      <div className="about-ref-page">
        <section className="about-ref-hero">
          <div className="about-ref-intro">
            <p className="home-ref-eyebrow">{siteContent.identity.location}</p>
            <h1>A little about me</h1>
            <Photo image={portrait} alt="Portrait of Kshitij Adhikaree" className="about-ref-portrait-mobile" />
            <p className="about-ref-lead">
              I’m {siteContent.identity.name}. I build apps and websites, and I’m just as happy with a
              camera in my hands as I am writing code.
            </p>
            <div className="about-ref-actions">
              <button className="ui-button" onClick={contact}>Get in touch</button>
              <a className="about-ref-outline" href="#my-story">More about my work ↓</a>
              <a className="home-ref-link" href="/Resume.pdf" target="_blank" rel="noreferrer">View my résumé ↗</a>
            </div>
          </div>
          <Photo image={portrait} alt="Portrait of Kshitij Adhikaree" className="about-ref-portrait" />
        </section>

        <section id="my-story" className="about-ref-story">
          <div>
            <h2>What draws me to this work</h2>
            <Photo image={photoGallery[0].image} alt={photoGallery[0].alt} />
          </div>
          <div className="about-ref-story-copy">
            <p>
              A photo can start with something as ordinary as the light on a building. An app can start
              with a small problem, like switching calendars just to check a date. Those are the kinds
              of details I like following.
            </p>
            <p>
              I like photographing things you might walk past on an ordinary day, from a market stall
              to a mural lit up at night. When I’m writing code, I like making things people can pick
              up and use right away.
            </p>
            <div className="about-ref-facts">
              <div><span>Based in</span><strong>{siteContent.identity.location}</strong></div>
              <div><span>I build</span><strong>Apps and websites</strong></div>
              <div><span>Behind the camera</span><strong>Photography and film</strong></div>
            </div>
          </div>
        </section>

        <section className="about-ref-section">
          <SectionHeading title="What I make" />
          <article className="about-ref-practice">
            <div>
              <h3>Apps and websites</h3>
              <p>
                I design and build websites and apps for everyday tasks. With KhelnaJaam, for example,
                you can find a sports venue nearby and book a place to play.
              </p>
              <Link className="visual-ref-secondary" href="/applications">Browse my software projects →</Link>
            </div>
            <Link href="/applications" aria-label="Browse my software projects">
              <Photo
                image={featuredWebsite.image}
                alt={`Screenshot of the ${featuredWebsite.title} website`}
                className="about-ref-project-image"
              />
            </Link>
          </article>
          <article className="about-ref-practice about-ref-practice-dark">
            <div className="about-ref-photo-collage">
              <Photo image={photoGallery[0].image} alt={photoGallery[0].alt} />
              <div>
                <Photo image={photoGallery[1].image} alt={photoGallery[1].alt} />
                <Photo image={photoGallery[2].image} alt={photoGallery[2].alt} />
              </div>
            </div>
            <div>
              <h3>Photography and film</h3>
              <p>
                I photograph landscapes and everyday life. I also make short films and reels, where
                I can spend a little longer with a place or follow a moment as it unfolds.
              </p>
              <div className="about-ref-actions">
                <Link className="about-ref-dark-button" href="/visuals">See my photos and videos →</Link>
                <Link className="about-ref-dark-link" href="/photography">Browse my photo gallery ↗</Link>
              </div>
            </div>
          </article>
        </section>

        <section className="about-ref-section">
          <SectionHeading title="Tools I use to build applications" />
          <ul className="about-ref-tools" role="list">
            {tools.map(([name, Icon, brandColor, backdrop]) => (
              <li key={name}>
                <span
                  className="about-ref-tool-icon"
                  data-backdrop={backdrop}
                  style={{ color: brandColor }}
                  title={name}
                  aria-hidden="true"
                >
                  <Icon focusable="false" />
                </span>
                <span className="sr-only">{name}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="about-ref-section">
          <SectionHeading
            title="A few apps I’ve built"
            action={<Link className="home-ref-link" href="/applications">See all software projects →</Link>}
          />
          <div className="about-ref-work">
            {selected.map((item) => (
              <article key={item.slug}>
                <Link href={`/work/${item.slug}`} aria-label={`Explore ${item.title}`}>
                  <Photo image={item.image} alt="" />
                </Link>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="about-ref-section">
          <SectionHeading title="What keeps me curious" />
          <div className="about-ref-curious">
            <div className="about-ref-curious-images">
              <Photo image={photoGallery[3].image} alt={photoGallery[3].alt} />
              <Photo image={photoGallery[4].image} alt={photoGallery[4].alt} />
            </div>
            <div>
              <article>
                <h3>Where the eye goes first</h3>
                <p>I like seeing how a change in framing can bring a detail into view.</p>
              </article>
              <article>
                <h3>What happens between shots</h3>
                <p>A cut can change the pace of a scene. I enjoy finding the moment to make it.</p>
              </article>
              <article>
                <h3>What makes an app easy to use</h3>
                <p>I look for steps I can take out so someone can get straight to what they came to do.</p>
              </article>
            </div>
          </div>
        </section>

        <section className="about-ref-philosophy">
          <p className="home-ref-eyebrow">How I work</p>
          <blockquote>“I like to start with a small idea, try it out, and pay attention to what I learn along the way.”</blockquote>
          <span>{siteContent.identity.name}</span>
        </section>

        <section className="about-ref-contact">
          <div>
            <h2>Have a project in mind?</h2>
            <p>Tell me what you’re working on and where you could use a hand.</p>
            <div className="about-ref-actions">
              <button className="ui-button" onClick={contact}>Get in touch</button>
              <a className="about-ref-outline" href={`mailto:${siteContent.contact.email}`}>{siteContent.contact.email}</a>
            </div>
          </div>
          <div className="about-ref-social">
            {siteContent.social.map(({ href, label }) => (
              <a key={label} href={href} target="_blank" rel="noreferrer">{label}</a>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
