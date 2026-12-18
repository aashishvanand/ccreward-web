"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const GUIDE_REGIONS = ["in", "sg"];

export default function HowToRegionRedirect() {
  const router = useRouter();

  useEffect(() => {
    let region = "in";
    try {
      const saved = (localStorage.getItem("app-region") || "").toLowerCase();
      if (GUIDE_REGIONS.includes(saved)) region = saved;
    } catch {
      // Storage blocked: fall back to the India guide
    }
    router.replace(`/${region}/howto`);
  }, [router]);

  return null;
}
