import spaceFlight from "../../public/images/projects/lost-in-space.jpg";
import alphaCentauri from "./space-alpha-centauri-a.png";
import solarSystem from "./space-solar-system.png";
import sirius from "./space-sirius.png";
import sun from "./space-sun.png";
import comaCluster from "./space-coma-cluster.png";
import warp from "./space-warp.png";
import sagittariusSide from "./space-sagittarius-side.png";
import sagittariusRear from "./space-sagittarius-rear.png";
import nebula from "./space-nebula.png";
import galaxy from "./space-galaxy.png";
import spaceLaunch from "../../public/images/projects/lost-in-space-launch.jpg";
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
    slug: "lost-in-space",
    icon: "/images/projects/lost-in-space-icon.svg",
    title: "Lost in Space",
    discipline: "Applications",
    categories: ["games"],
    type: "Interactive 3D game",
    description: "I turned my 404 page into a space game. Pilot a shuttle past Saturn, explore distant moons, and take photos along the way.",
    role: "Game design and development",
    image: spaceFlight,
    detailCover: { image: spaceLaunch, alt: "Lost in Space launch console with Saturn and Titan" },
    gallery: [alphaCentauri, sagittariusSide, galaxy],
    playUrl: "/lost-in-space",
    previews: [
      { image: sagittariusSide, title: "Sagittarius A*", alt: "Side view of a rocket approaching the glowing disk of Sagittarius A*" },
      { image: alphaCentauri, title: "Alpha Centauri A", alt: "A spacecraft approaching Alpha Centauri A" },
      { image: solarSystem, title: "Solar System", alt: "A solar-powered spacecraft facing the Sun" },
      { image: sirius, title: "Sirius", alt: "An astronaut silhouetted against blue Sirius" },
      { image: sun, title: "Sun", alt: "An astronaut floating beside the Sun" },
      { image: comaCluster, title: "Coma Cluster", alt: "An astronaut looking into the Coma Cluster" },
      { image: warp, title: "En route to Sagittarius A*", alt: "A rocket flying through blue star trails toward Sagittarius A*" },
      { image: sagittariusRear, title: "Sagittarius A*", alt: "View from behind the rocket facing the black hole" },
      { image: nebula, title: "Deep space", alt: "A rocket flying into clouds of blue and copper dust" },
      { image: galaxy, title: "Deep space", alt: "A rocket beside a luminous spiral galaxy" },
    ],
    tools: ["Three.js", "WebGL", "React", "Next.js"],
    status: "published",
    challenge: "A broken link leaves you with nowhere to go. I liked the idea of giving you an entire solar system to explore instead.",
    process: "I built the flight scene in Three.js and used React for the controls and map. The hardest part was keeping a small moon in view as the camera moved from interplanetary distances to a close approach.",
    outcome: "You can fly by hand or pick a destination and let autopilot take over. The same game still opens whenever someone follows a missing link on this site.",
  },
  {
    slug: "horizon-tech-global",
    title: "Horizon Tech Global",
    discipline: "Applications",
    year: "2025",
    type: "Website",
    description: "I helped plan, design, and build a website for Horizon Tech Global. It gives visitors one place to see how the team can help with development, design, and SEO.",
    role: "Planning, design direction, and development",
    image: horizonTech,
    icon: "/images/projects/horizontech-icon.png",
    gallery: [horizonTech],
    externalUrl: "https://horizon-tech-olive.vercel.app/",
    tools: ["Next.js", "React", "Tailwind CSS", "Framer Motion"],
    status: "published",
    challenge: "The team covers a lot of ground. We wanted each service to have enough room without making the site harder to browse.",
    process: "We grouped related services, built reusable sections, and used type and motion to guide visitors down the page.",
    outcome: "Each service now has a clear place, so visitors can go straight to the work they’re interested in.",
  },
  ...[
    { slug: "khelna-jaam", title: "KhelnaJaam", testingEnabled: true, categories: ["apps", "websites"], type: "App and website", image: khelnaJaam, icon: "/images/projects/khelna-jaam-icon.png", externalUrl: "https://khelnajaam.com", description: "I built KhelnaJaam for people looking for a place to play. You can find sports venues nearby, book a spot, and get players together for a match." },
    { slug: "patro", title: "Patro", testingEnabled: true, categories: ["apps"], type: "App", image: patro, icon: "/images/projects/patro-icon.png", playStoreOptInUrl: "https://play.google.com/apps/testing/com.neppatro.myapp", description: "Patro puts Nepali and Gregorian dates in one calendar. You can convert a date and see when festivals fall without switching between calendars." },
    { slug: "tuno", title: "Tuno", testingEnabled: true, categories: ["apps"], type: "App", image: tuno, icon: "/images/projects/tuno-icon.png", playStoreOptInUrl: "https://play.google.com/apps/testing/com.kshitij121.guitartuner", description: "Open Tuno, play a string, and see its pitch right away. The app works offline, so you can tune your guitar wherever you practice." },
    { slug: "shadow-swap", title: "Shadow Swap", testingEnabled: true, categories: ["games"], type: "Game", image: shadowSwap, description: "I built Shadow Swap: Journey Begins, a fantasy game. The preview shows a world of floating ruins and glowing portals." },
    { slug: "vertex-treks", title: "Vertex Treks", categories: ["websites"], type: "Website", image: vertexTreks, icon: "/images/projects/vertex-treks-icon.png", description: "I built this website for Vertex Treks so travelers can explore Himalayan treks and start planning a trip." },
    { slug: "composia", title: "Composia", testingEnabled: true, categories: ["apps"], type: "App", image: composia, icon: "/images/projects/composia-icon.png", playStoreOptInUrl: "https://play.google.com/store/apps/details?id=com.kshitij121.composia", description: "I built Composia for people who want to practice framing a shot. You can explore cinematography, work with photos and videos, and learn how to edit what you capture." },
    {
      slug: "teamup",
      title: "TeamUp",
      testingEnabled: true,
      playStoreOptInUrl: "https://play.google.com/store/apps/details?id=com.teamUp.teamManagementApp",
      categories: ["apps"],
      type: "App",
      image: teamUp,
      icon: "/images/projects/teamup-icon.png",
      description: "TeamUp helps you turn a list of players into teams. Draw names at random, balance the sides, or build your own lineup. You can save, reuse, and share lineups, and the app works offline without an account.",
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
