import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/router";
import { FiHome, FiCode, FiImage, FiUser, FiSearch, FiSun, FiMoon } from "react-icons/fi";

const links = [
  { href: "/", label: "Home", Icon: FiHome },
  { href: "/applications", label: "Code", Icon: FiCode },
  { href: "/visuals", label: "Visuals", Icon: FiImage },
  { href: "/about", label: "About", Icon: FiUser },
];

function Navigation({ active }) {
  const navRef = useRef(null);
  const [indicator, setIndicator] = useState(null);
  useEffect(() => {
    const measure = () => {
      const nav = navRef.current;
      const item = nav?.querySelector('[aria-current="page"]');
      if (item) setIndicator({ left: item.offsetLeft, width: item.offsetWidth });
    };
    measure();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    if (navRef.current) observer?.observe(navRef.current);
    return () => observer?.disconnect();
  }, [active]);
  return <nav className="ref-nav" ref={navRef} aria-label="Primary navigation">{indicator && <span aria-hidden="true" className="ref-nav-indicator" style={{ transform: `translateX(${indicator.left}px)`, width: indicator.width }} />}{links.map(({ href, label, Icon }) => <Link key={href} href={href} aria-current={active === href ? "page" : undefined}>{active === href && <Icon aria-hidden="true" />}<span>{label}</span></Link>)}</nav>;
}

export default function PortfolioNav({ mode, setMode, onSearch }) {
  const { pathname } = useRouter();
  const active = pathname === "/" ? "/" : ["/applications", "/projects"].includes(pathname) || pathname.startsWith("/work/") ? "/applications" : ["/visuals", "/photography", "/videography"].includes(pathname) ? "/visuals" : pathname === "/about" ? "/about" : null;
  const search = <button className="ref-circle ref-search" onClick={onSearch} aria-label="Search portfolio" title="Search portfolio (Ctrl/⌘ K)"><FiSearch aria-hidden="true" /></button>;
  return <><header className="ref-header"><Link href="/" className="ref-brand" aria-label="Kshitij Adhikaree home"><Image src={mode === "dark" ? "/images/logo/2.svg" : "/images/logo/1.svg"} width={40} height={40} alt="" /></Link><div className="ref-desktop-navigation"><Navigation active={active}/>{search}</div><button className="ref-circle ref-theme" onClick={() => setMode(mode === "dark" ? "light" : "dark")} aria-label={`Switch to ${mode === "dark" ? "light" : "dark"} mode`}>{mode === "dark" ? <FiSun aria-hidden="true" /> : <FiMoon aria-hidden="true" />}</button></header><div className="ref-mobile-navigation"><Navigation active={active}/>{search}</div></>;
}
