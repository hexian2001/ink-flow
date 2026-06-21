import { useEffect, useState } from "react";

export function useHashRoute(): [string, (path: string) => void] {
  const getHash = () => {
    const h = window.location.hash.slice(1);
    return h.startsWith("/") ? h : "/";
  };
  const [path, setPath] = useState(getHash);
  useEffect(() => {
    const onHashChange = () => setPath(getHash());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);
  const navigate = (newPath: string) => {
    window.location.hash = newPath.startsWith("/") ? newPath : "/" + newPath;
  };
  return [path, navigate];
}

export function navigateTo(path: string) {
  window.location.hash = path.startsWith("/") ? path : "/" + path;
}
