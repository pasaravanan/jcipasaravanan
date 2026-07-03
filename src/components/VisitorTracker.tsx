import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { startTracker, trackPageview } from "@/lib/tracker";

export default function VisitorTracker() {
  const location = useLocation();

  useEffect(() => {
    startTracker();
  }, []);

  useEffect(() => {
    if (location.pathname.startsWith("/admin")) return;
    trackPageview(location.pathname);
  }, [location.pathname]);

  return null;
}