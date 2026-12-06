import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "RukuCakeBerry — প্রতিটি কামড়ে মিষ্টি ভালোবাসা",
    short_name: "RukuCakeBerry",
    description:
      "RukuCakeBerry (www.rukucakeberry.com) — Winter cakes, pastries, singara, somocha & homemade food processing by Rokeya Begum.",
    start_url: "/",
    display: "standalone",
    background_color: "#fffbf5",
    theme_color: "#9f1239",
    icons: [
      {
        src: "/cakeberry-logo.jpg?v=2",
        sizes: "1024x1024",
        type: "image/jpeg",
        purpose: "any",
      },
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
