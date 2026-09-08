import { ImageResponse } from "next/og";

type IconeContexto = {
  params: Promise<{ tamanho: string }>;
};

const tamanhosPermitidos = new Set([192, 512]);

export async function GET(_request: Request, contexto: IconeContexto) {
  const { tamanho } = await contexto.params;
  const dimensao = Number(tamanho);

  if (!tamanhosPermitidos.has(dimensao)) {
    return new Response("Ícone não encontrado", { status: 404 });
  }

  return new ImageResponse(
    (
      <div
        style={{
          alignItems: "center",
          background: "#047857",
          color: "white",
          display: "flex",
          fontSize: dimensao * 0.46,
          fontWeight: 800,
          height: "100%",
          justifyContent: "center",
          letterSpacing: -dimensao * 0.04,
          width: "100%",
        }}
      >
        N
      </div>
    ),
    {
      width: dimensao,
      height: dimensao,
      headers: {
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    },
  );
}
