/* =============================================================
 * shared/catalog.ts: business settings shared by browser + server
 * -------------------------------------------------------------
 * Edit this file to change the brand name, prices, credit packs,
 * models and scenes. Import with '#shared/catalog'.
 * ============================================================= */

import presetModels from './preset-models.json';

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

/** Photos of real people as the model are turned off: only synthetic (AI / catalog) models.
 *  Keeps the product clear of face-swap / likeness risks (payment provider policy). */
export const ALLOW_MODEL_UPLOAD = false;

export type PackId = 'starter' | 'shop' | 'pro';

export interface Pack {
  id: PackId;
  credits: number; // generations per purchase (or per month for plans)
  priceUsd: number; // must match the product price you create in Dodo Payments
  interval: 'once' | 'month'; // one-time pack or monthly subscription
  highlight?: boolean;
}

/**
 * Prices in USD (works in every country you advertise in).
 * • starter: one-time, credits never expire → easy first purchase
 * • shop/pro: monthly subscriptions; each paid month ADDS credits (unused ones carry over)
 * In Dodo create: 1 one-time product ($9) + 2 monthly subscription products ($19, $59).
 */
export const PACKS: Pack[] = [
  { id: 'starter', credits: 8, priceUsd: 9, interval: 'once' },
  { id: 'shop', credits: 20, priceUsd: 19, interval: 'month', highlight: true },
  { id: 'pro', credits: 70, priceUsd: 59, interval: 'month' },
];

export const packById = (id: string) => PACKS.find((p) => p.id === id);

/* ---------- AI models (no photo: the AI invents the person) ----------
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

/* ---------- Catalog models: AI-generated people with a photo ----------
 * Defined in shared/preset-models.json. Photos are created once with
 * `npm run presets:models` (FASHN model-create) and saved to
 * public/presets/models/<id>.jpg; the script then sets "ready": true.
 * Only ready models are shown to shoppers.
 */
export interface PresetModel {
  id: string;
  name: string;
  label: Localized;
  prompt: string;
  ready: boolean;
}

export const PRESET_MODELS: PresetModel[] = presetModels as PresetModel[];
export const presetModelImage = (id: string) => `/presets/models/${id}.jpg`;

/* ---------- Backgrounds (photos in public/presets/backgrounds/) ----------
 * Shops can also upload their own background.
 * `prompt` helps the AI blend the model into the scene (sent in English).
 */
export interface BackgroundPreset {
  id: string;
  label: Localized;
  image: string;
  prompt: string;
}

export const BACKGROUNDS: BackgroundPreset[] = [
  {
    id: 'estudio-blanco',
    label: { es: 'Estudio blanco', en: 'White studio' },
    image: '/presets/backgrounds/estudio-blanco.jpg',
    prompt: 'seamless white photo studio backdrop, soft even studio lighting',
  },
  {
    id: 'estudio-beige',
    label: { es: 'Estudio beige', en: 'Beige studio' },
    image: '/presets/backgrounds/estudio-beige.jpg',
    prompt: 'seamless warm beige studio backdrop, soft diffused lighting',
  },
  {
    id: 'estudio-terracota',
    label: { es: 'Estudio terracota', en: 'Terracotta studio' },
    image: '/presets/backgrounds/estudio-terracota.jpg',
    prompt: 'seamless terracotta-colored studio backdrop, warm soft lighting',
  },
  {
    id: 'calle-santiago',
    label: { es: 'Calle', en: 'Street' },
    image: '/presets/backgrounds/calle-santiago.jpg',
    prompt: 'sunny city sidewalk with trees and an iron fence, natural daylight, street-style photo',
  },
];

export const DISCOUNT_CHOICES = [10, 15, 20, 30, 40, 50];
export const MAX_DISCOUNT = 90;
