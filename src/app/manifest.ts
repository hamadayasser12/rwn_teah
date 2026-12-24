import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "RWN Teacher OS — RWN Tech",
    short_name: "RWN Teacher",
    description:
      "منصة RWN Tech المتكاملة لإدارة الطلاب والمجموعات والحضور بالباركود والمدفوعات والامتحانات — مجاني بالكامل لأول ١٠٠ مدرس.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    dir: "rtl",
    lang: "ar-EG",
    background_color: "#080c16",
    theme_color: "#080c16",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
