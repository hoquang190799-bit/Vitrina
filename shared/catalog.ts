/* =============================================================
 * shared/catalog.ts: business settings shared by browser + server
 * -------------------------------------------------------------
 * Edit this file to change the brand name, prices, credit packs,
 * models and scenes. Import with '#shared/catalog'.
 * ============================================================= */

export type Lang = 'es' | 'en';
export type Localized = Record<Lang, string>;

/* ---------- Brand ---------- */
export const SITE = {
  name: 'Vitrina',
  tagline: { es: 'Fotos con modelo para tu tienda de ropa', en: 'On-model photos for your clothing store' } as Localized,
  contactEmail: 'hola@vitrina.example', // TODO: your real support email
  legalName: 'Vitrina Studio', // TODO: your legal/business name for the Terms page
  // Real before/after photos for the landing page (put files in /public/landing/).
  // Empty = an illustrated placeholder is shown. Real results sell much better!
  landingBefore: '', // e.g. '/landing/before.jpg'
  landingAfter: '', // e.g. '/landing/after.jpg'
};

/* ---------- Credits ----------
 * 1 credit = 1 generation = 3 photos.
 * Every new account gets 1 FREE generation (watermarked).
 */
export const PHOTOS_PER_GENERATION = 3;

export type PackId = 'starter' | 'pro';

export interface Pack {
  id: PackId;
  credits: number; // generations
  priceUsd: number; // must match the product price you create in Dodo Payments
  highlight?: boolean;
}

// Prices are shown in USD so the same page works in every country you advertise in.
export const PACKS: Pack[] = [
  { id: 'starter', credits: 10, priceUsd: 5 },
  { id: 'pro', credits: 40, priceUsd: 15, highlight: true },
];

export const packById = (id: string) => PACKS.find((p) => p.id === id);

/* ---------- Models (who wears the garment) ----------
 * `prompt` is sent to the AI in English.
 */
export interface ModelPreset {
  id: string;
  label: Localized;
  prompt: string;
}

export const MODELS: ModelPreset[] = [
  {
    id: 'woman',
    label: { es: 'Mujer', en: 'Woman' },
    prompt: 'a Latin American woman in her late 20s with a natural, friendly look and light makeup',
  },
  {
    id: 'man',
    label: { es: 'Hombre', en: 'Man' },
    prompt: 'a Latin American man in his late 20s with a natural, relaxed look',
  },
  {
    id: 'curvy',
    label: { es: 'Curvy', en: 'Curvy' },
    prompt: 'a curvy, plus-size Latin American woman in her early 30s with a confident, warm look',
  },
];

/* ---------- Scenes (where the photo is taken) ----------
 * `colors` paint the scene card in the UI (no image files needed).
 */
export interface ScenePreset {
  id: string;
  label: Localized;
  hint: Localized;
  colors: [string, string];
  prompt: string;
}

export const SCENES: ScenePreset[] = [
  {
    id: 'studio-white',
    label: { es: 'Estudio blanco', en: 'White studio' },
    hint: { es: 'Limpio, ideal para catálogo', en: 'Clean, catalog style' },
    colors: ['#F8FAFC', '#E2E8F0'],
    prompt: 'clean seamless white photo studio background, soft even studio lighting',
  },
  {
    id: 'studio-warm',
    label: { es: 'Estudio cálido', en: 'Warm studio' },
    hint: { es: 'Beige, elegante', en: 'Beige, elegant' },
    colors: ['#F5E6D3', '#E7C9A9'],
    prompt: 'minimal studio with a warm beige backdrop, soft diffused light, elegant mood',
  },
  {
    id: 'city',
    label: { es: 'Ciudad', en: 'City street' },
    hint: { es: 'Calle con estilo urbano', en: 'Urban street style' },
    colors: ['#CBD5E1', '#64748B'],
    prompt: 'stylish Latin American city street with classic facades, natural daylight, street-style fashion photo',
  },
  {
    id: 'cafe',
    label: { es: 'Café', en: 'Café' },
    hint: { es: 'Acogedor, lifestyle', en: 'Cozy lifestyle' },
    colors: ['#E8D5C4', '#A47551'],
    prompt: 'cozy modern café interior with warm wood and plants, soft window light, lifestyle photo',
  },
  {
    id: 'beach',
    label: { es: 'Playa', en: 'Beach' },
    hint: { es: 'Verano, mar y sol', en: 'Summer, sea and sun' },
    colors: ['#BAE6FD', '#FDE68A'],
    prompt: 'sunny beach promenade by the sea, golden hour light, summer mood',
  },
  {
    id: 'park',
    label: { es: 'Parque', en: 'Park' },
    hint: { es: 'Verde y natural', en: 'Green and natural' },
    colors: ['#D9F99D', '#4D7C0F'],
    prompt: 'green urban park with trees and soft natural daylight, fresh relaxed mood',
  },
  {
    id: 'boutique',
    label: { es: 'Boutique', en: 'Boutique' },
    hint: { es: 'Interior de tienda', en: 'Store interior' },
    colors: ['#FCE7F3', '#BE185D'],
    prompt: 'chic boutique clothing store interior with racks and warm lighting, editorial look',
  },
  {
    id: 'night',
    label: { es: 'Noche', en: 'Night out' },
    hint: { es: 'Luces de ciudad, fiesta', en: 'City lights, party' },
    colors: ['#312E81', '#F472B6'],
    prompt: 'evening city scene with warm bokeh lights, night-out fashion mood',
  },
];

export const DISCOUNT_CHOICES = [10, 15, 20, 30, 40, 50];
export const MAX_DISCOUNT = 90;
