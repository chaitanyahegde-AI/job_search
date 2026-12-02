import { useEffect, useState } from "react";

/** Minimal hash router: "#/app/jobs" → ["app", "jobs"]. */
export function useRoute(): string[] {
  const read = () => location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  const [parts, setParts] = useState(read);
  useEffect(() => {
    const on = () => {
      setParts(read());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return parts;
}

export const navigate = (path: string) => {
  location.hash = path.startsWith("/") ? path : `/${path}`;
};

export const href = (path: string) => `#${path.startsWith("/") ? path : `/${path}`}`;
