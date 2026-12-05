import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { createPortal } from "react-dom";
import { useRouter } from "next/router";
import { useTheme } from "@/components/ThemeContext";
import { siteContent } from "@/data/siteContent";
import { work } from "@/data/work";
import { photoGallery } from "@/data/photography";
import PortfolioNav from "@/components/PortfolioNav";

export function Dialog({
  title,
  onClose,
  children,
  hideHeader = false,
  outsideClose = false,
}) {
  const panel = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    (
      panel.current?.querySelector("input") ||
      panel.current?.querySelector("button, a") ||
      panel.current
    )?.focus();
    const key = (event) => {
      if (event.key === "Escape") onClose();
      if (event.key !== "Tab") return;
      const items = [
        ...(panel.current?.querySelectorAll(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])',
        ) || []),
      ].filter(
        (item) =>
          item.getClientRects().length &&
          getComputedStyle(item).visibility !== "hidden",
      );
      if (!items.length) {
        event.preventDefault();
        panel.current?.focus();
        return;
      }
      if (event.shiftKey && document.activeElement === items[0]) {
        event.preventDefault();
        items[items.length - 1].focus();
      }
      if (
        !event.shiftKey &&
        document.activeElement === items[items.length - 1]
      ) {
        event.preventDefault();
        items[0].focus();
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      document.body.style.overflow = oldOverflow;
      previous?.focus();
    };
  }, [onClose]);
  const overlay = (
    <div
      className="ui-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={panel}
        className="ui-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
      >
        {!hideHeader && (
          <div className="ui-dialog-head">
            <h2>{title}</h2>
          </div>
        )}
        {(!hideHeader || outsideClose) && (
          <button
            className="gallery-ref-viewer-close"
            onClick={onClose}
            aria-label="Close dialog"
          >
            ✕
          </button>
        )}
        {children}
      </section>
    </div>
  );
  return typeof document === "undefined"
    ? null
    : createPortal(
        overlay,
        document.querySelector(".ui-site") || document.body,
      );
}

export function PortfolioShell({ children }) {
  const router = useRouter();
  const { mode, setMode } = useTheme();
  const [dialog, setDialog] = useState(null);
  const [query, setQuery] = useState("");
  useEffect(() => {
    const key = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setDialog("search");
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    const open = () => setDialog("contact");
    window.addEventListener("portfolio:contact", open);
    return () => window.removeEventListener("portfolio:contact", open);
  }, []);
  useEffect(() => {
    setDialog(null);
  }, [router.asPath]);
  const entries = [
    { title: "Home", href: "/" },
    { title: "Code", href: "/applications" },
    { title: "Visuals", href: "/visuals" },
    { title: "Photography", href: "/photography" },
    { title: "Film", href: "/videography" },
    { title: "About", href: "/about" },
    ...work
      .filter((item) => item.status === "published")
      .map((item) => ({
        title: item.title,
        description: item.description,
        href: `/work/${item.slug}`,
      })),
    ...photoGallery.map((photo) => ({
      title: photo.title,
      description: photo.caption,
      href: "/photography",
    })),
  ];
  const results = entries.filter((entry) =>
    `${entry.title} ${entry.description || ""}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const close = useCallback(() => setDialog(null), []);
  return (
    <div className="ui-site">
      <PortfolioNav
        mode={mode}
        setMode={setMode}
        onSearch={() => {
          setQuery("");
          setDialog("search");
        }}
      />
      {children}
      <footer className="ref-footer">
        <div className="ref-footer-inner">
          <span>KSHITIJ ADHIKAREE · KATHMANDU</span>
          {router.pathname === "/about" ? (
            <span>CODE · IMAGE · MOTION</span>
          ) : (
            <div>
              {siteContent.social
                .filter((item) =>
                  ["GitHub", "YouTube", "Instagram"].includes(item.label),
                )
                .map((item) => (
                  <a
                    key={item.label}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {item.label}
                  </a>
                ))}
            </div>
          )}
        </div>
      </footer>
      {dialog === "search" && (
        <Dialog title="Search the portfolio" onClose={close}>
          <input
            className="ui-search"
            placeholder="Search projects, photos, and pages"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Search portfolio"
          />
          <div className="ui-results">
            {results.map((item) => (
              <Link
                key={item.href + item.title}
                href={item.href}
                onClick={close}
              >
                <strong>{item.title}</strong>
                <span>{item.description}</span>
              </Link>
            ))}
            {!results.length && <p>No results found.</p>}
          </div>
        </Dialog>
      )}
      {dialog === "contact" && (
        <Dialog title="Start a conversation" onClose={close}>
          <p className="ui-muted">
            Tell me about your project, idea, or collaboration.
          </p>
          <p>{siteContent.contact.email}</p>
          <a
            className="ui-button"
            href={`mailto:${siteContent.contact.email}?subject=${encodeURIComponent(siteContent.contact.subject)}&body=${encodeURIComponent("Hello Kshitij,\n\nI'd like to discuss a project.")}`}
          >
            Open mail client ↗
          </a>
        </Dialog>
      )}
    </div>
  );
}
