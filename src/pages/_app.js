import "@/styles/globals.css";
import { Cormorant_Garamond, DM_Mono, DM_Sans } from "next/font/google";
import Head from "next/head";
import NavBar from "@/components/NavBar";
import Footer from "@/components/Footer";
import { ThemeProvider } from "@/components/ThemeContext";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useRouter } from "next/router";
import RouteTransition from "@/components/RouteTransition";
import { PortfolioShell } from "@/components/PortfolioUI";
import { HomePage, CodePage, VisualsPage, AboutPage } from "@/components/PortfolioPages";
import ReferenceHome from "@/components/ReferenceHome";
import ReferenceCode from "@/components/ReferenceCode";
import ReferenceVisuals from "@/components/ReferenceVisuals";
import ReferenceAbout from "@/components/ReferenceAbout";
import ReferenceDetail from "@/components/ReferenceDetail";
import ReferenceGallery from "@/components/ReferenceGallery";
import "@/styles/redesign.css";

const display = Cormorant_Garamond({ subsets: ["latin"], variable: "--font-display", weight: ["400", "500", "600", "700"] });
const body = DM_Sans({ subsets: ["latin"], variable: "--font-body", weight: ["400", "500", "600", "700"] });
const mono = DM_Mono({ subsets: ["latin"], variable: "--font-mono", weight: ["400", "500"] });

export default function App({ Component, pageProps }) {
  const router = useRouter();
  const reducedMotion = useReducedMotion();
  const redesigned = {
    "/": <ReferenceHome />,
    "/applications": <ReferenceCode />,
    "/projects": <ReferenceCode />,
    "/visuals": <ReferenceVisuals />,
    "/photography": <ReferenceGallery />,
    "/videography": <ReferenceVisuals initialFilter="film" />,
    "/about": <ReferenceAbout />,
    "/work/[slug]": <ReferenceDetail item={pageProps.item} />,
  };

  return (
    <>
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#111110" />
        <link rel="icon" href="/favicon.ico" />
      </Head>
      <ThemeProvider>
        <div className={`${display.variable} ${body.variable} ${mono.variable} min-h-screen bg-[var(--paper)] text-[var(--ink)]`}>
          <PortfolioShell>
          <main className="route-content">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={router.asPath}
                initial={reducedMotion ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? undefined : { opacity: 0, y: -10 }}
                transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
              >
                {redesigned[router.pathname] || <Component {...pageProps} />}
              </motion.div>
            </AnimatePresence>
          </main>
          </PortfolioShell>
          <div className="grain fixed inset-0 z-50" aria-hidden="true" />
          <RouteTransition />
        </div>
      </ThemeProvider>
    </>
  );
}
