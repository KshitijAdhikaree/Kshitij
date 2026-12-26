import horizonTech from "../../public/images/projects/horizontech.jpg";
import khelnaJaam from "../../public/images/projects/KhelnaJaam.png";
import patro from "../../public/images/projects/Patro_ Your Dates, Your Culture.png";
import tuno from "../../public/images/projects/Tuno Guitar Tuner App Banner.png";
import shadowSwap from "../../public/images/projects/Shadow Swap_ Journey Begins.png";
import vertexTreks from "../../public/images/projects/vertex-treks.png";
import composia from "../../public/images/projects/composia.png";
import teamUp from "../../public/images/projects/teamup.png";
import profile from "../../public/images/profile/developer.png";

// Optional per-project access: testingAccess: { enabled: true,
// ...codeSathiTestingCommunity, playStoreOptInUrl }. Public apps may use
// playStoreUrl instead. Add only confirmed per-app opt-in URLs.
export const codeSathiTestingCommunity = {
  groupName: "Code Sathi",
  groupJoinUrl: "https://groups.google.com/g/code-sathi",
};

/** @type {import("./types").Project[]} */
export const work = [
  {
    slug: "horizon-tech-global",
    title: "Horizon Tech Global",
    discipline: "Applications",
    year: "2025",
    type: "Digital experience",
    description: "A confident digital home for a technology partner working across development, design, SEO, and growth.",
    role: "Strategy, design direction, and development",
    image: horizonTech,
    icon: "/images/projects/horizontech-icon.png",
    gallery: [horizonTech],
    externalUrl: "https://horizon-tech-olive.vercel.app/",
    tools: ["Next.js", "React", "Tailwind CSS", "Framer Motion"],
    status: "published",
    challenge: "Translate a broad service offering into a focused, credible experience that helps potential partners understand the value quickly.",
    process: "We created a structured visual system with clear moments of emphasis, confident typography, and a modular content rhythm.",
    outcome: "A sharper digital presence that gives the business a more memorable point of view.",
  },
  ...[
    { slug: "khelna-jaam", title: "KhelnaJaam", testingEnabled: true, categories: ["apps", "websites"], type: "App & Website", image: khelnaJaam, icon: "/images/projects/khelna-jaam-icon.png", externalUrl: "https://khelnajaam.com", description: "Find nearby sports venues, book a place to play, and bring players together. KhelnaJaam makes it easier to discover your next match." },
    { slug: "patro", title: "Patro", testingEnabled: true, categories: ["apps"], type: "App", image: patro, icon: "/images/projects/patro-icon.png", playStoreOptInUrl: "https://play.google.com/apps/testing/com.neppatro.myapp", description: "Keep Nepali and Gregorian dates together in one calendar. Patro brings date conversion and festival information into a simple, everyday view." },
    { slug: "tuno", title: "Tuno", testingEnabled: true, categories: ["apps"], type: "App", image: tuno, icon: "/images/projects/tuno-icon.png", playStoreOptInUrl: "https://play.google.com/apps/testing/com.kshitij121.guitartuner", description: "Tune your guitar in real time with a clear, simple interface that works offline." },
    { slug: "shadow-swap", title: "Shadow Swap", testingEnabled: true, categories: ["games"], type: "Game", image: shadowSwap, description: "Shadow Swap: Journey Begins." },
    { slug: "vertex-treks", title: "Vertex Treks", categories: ["websites"], type: "Website", image: vertexTreks, icon: "/images/projects/vertex-treks-icon.png", description: "A digital experience for Vertex Treks." },
    { slug: "composia", title: "Composia", testingEnabled: true, categories: ["apps"], type: "App", image: composia, icon: "/images/projects/composia-icon.png", playStoreOptInUrl: "https://play.google.com/store/apps/details?id=com.kshitij121.composia", description: "Practice framing photos and videos, explore cinematography, and learn how to edit your shots." },
    {
      slug: "teamup",
      title: "TeamUp",
      testingEnabled: true,
      playStoreOptInUrl: "https://play.google.com/store/apps/details?id=com.teamUp.teamManagementApp",
      categories: ["apps"],
      type: "App",
      image: teamUp,
      icon: "/images/projects/teamup-icon.png",
      description: "TeamUp is a simple sports team organizer that helps you manage players, create random or balanced teams, and design custom lineups. Save, replay, and share your teams across multiple sports. Everything works offline, with no account required.",
    },
  ].map(project => ({ ...project, discipline: "Applications", gallery: [project.image], tools: [], status: "published", ...(project.testingEnabled ? { testingAccess: { enabled: true, ...codeSathiTestingCommunity, ...(project.playStoreOptInUrl ? { playStoreOptInUrl: project.playStoreOptInUrl } : {}), ...(project.slug === "khelna-jaam" ? { playStoreComingSoon: true } : {}) } } : {}) })),
  {
    slug: "through-the-lens",
    title: "Through the lens",
    discipline: "Photography",
    year: "2026",
    type: "Selected photographs",
    description: "A developing collection of quiet frames, human details, and places that reward a slower look.",
    role: "Photography and edit",
    image: profile,
    gallery: [profile],
    externalUrl: null,
    tools: ["Photography", "Color direction", "Curation"],
    status: "draft",
    challenge: "Build a visual archive with a consistent emotional temperature across different places and subjects.",
    process: "This collection is being shaped through observation, restraint, and a preference for honest light.",
    outcome: "A forthcoming visual series for the photography practice.",
  },
  {
    slug: "moving-images",
    title: "Moving images",
    discipline: "Videography",
    year: "2026",
    type: "Visual stories",
    description: "A forthcoming collection of short films, movement studies, and visual stories built around atmosphere.",
    role: "Direction, cinematography, and edit",
    image: profile,
    gallery: [profile],
    externalUrl: null,
    tools: ["Direction", "Cinematography", "Edit"],
    status: "draft",
    challenge: "Find the emotional thread in a place, person, or idea and give it a visual rhythm.",
    process: "The series is being developed through patient observation, intentional framing, and a tactile edit.",
    outcome: "A forthcoming body of moving-image work for selected collaborations.",
  },];



/** @param {string} slug */
export const getWorkBySlug = (slug) => work.find((item) => item.slug === slug);
