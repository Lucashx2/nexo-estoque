import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Nexo Estoque",
    short_name: "Nexo",
    description: "Controle de estoque para pequenos vendedores.",
    start_url: "/painel",
    scope: "/",
    display: "standalone",
    background_color: "#f1f5f9",
    theme_color: "#047857",
    lang: "pt-BR",
    categories: ["business", "productivity"],
    icons: [
      {
        src: "/pwa-icon/192",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/pwa-icon/512",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
