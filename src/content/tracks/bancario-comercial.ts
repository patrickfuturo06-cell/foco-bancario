import type { Track } from "@/domain/types";

export const BANCARIO_COMERCIAL_TRACK: Track = {
  id: "bancario-comercial",
  name: "Bancário Comercial — Cesgranrio",
  description:
    "Núcleo unificado para Escriturário / Agente Comercial e Técnico Bancário Novo (Banco do Brasil, Caixa e BASA).",
  source: "curated",
  subjects: [
    {
      id: "conhecimentos-bancarios",
      name: "Conhecimentos Bancários",
      weight: 3,
      colorToken: "orange",
    },
    {
      id: "vendas-negociacao",
      name: "Vendas e Negociação",
      weight: 3,
      colorToken: "amber",
    },
    {
      id: "lingua-portuguesa",
      name: "Língua Portuguesa",
      weight: 2,
      colorToken: "stone",
    },
    {
      id: "matematica-financeira",
      name: "Matemática Financeira",
      weight: 2,
      colorToken: "emerald",
    },
    {
      id: "informatica",
      name: "Informática",
      weight: 1,
      colorToken: "sky",
    },
    {
      id: "atualidades-mercado",
      name: "Atualidades do Mercado Financeiro",
      weight: 1,
      colorToken: "violet",
    },
  ],
};
