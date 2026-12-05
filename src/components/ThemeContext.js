import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [mode, setModeState] = useState("light");
  const explicitPreference = useRef(null);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    let saved = null;
    try {
      saved = window.localStorage.getItem("theme");
    } catch {}
    explicitPreference.current =
      saved === "dark" || saved === "light" ? saved : null;
    setModeState(
      explicitPreference.current || (media.matches ? "dark" : "light"),
    );
    const onChange = (event) => {
      if (!explicitPreference.current)
        setModeState(event.matches ? "dark" : "light");
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", mode === "dark");
  }, [mode]);

  const setMode = useCallback((next) => {
    explicitPreference.current = next;
    setModeState(next);
    try {
      window.localStorage.setItem("theme", next);
    } catch {}
  }, []);

  return (
    <ThemeContext.Provider value={{ mode, setMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
