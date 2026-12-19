import Fuse from 'fuse.js';

/**
 * Correspondance "garde-manger" ↔ ingrédients des recettes.
 *  1. normalisation : minuscules, sans accents, sans quantités ni unités ("2 fsas dyal thoum" -> "thoum")
 *  2. synonymes : darija / français / anglais ramenés à un même mot ("ail", "garlic" -> "thoum")
 *  3. recherche approximative avec Fuse.js (tolère les fautes : "tomatos", "djaja", "zitoune"...)
 */

export type Aisle = 'produce' | 'meat' | 'dairy' | 'spices' | 'pantry' | 'other';

export const AISLE_LABELS: Record<Aisle, string> = {
  produce: 'Khodra & fakya · Produce',
  meat: 'Lhem & djaj · Meat',
  dairy: 'Bid, zbda & l7lib · Dairy & eggs',
  spices: 'Tawabil · Spices',
  pantry: 'Lbqala · Pantry',
  other: 'Okhrin · Other'
};

/** Mot canonique (darija) -> synonymes acceptés + rayon du magasin. */
const DICTIONARY: Record<string, { aliases: string[]; aisle: Aisle }> = {
  djaj: { aliases: ['djaja', 'poulet', 'chicken', 'dajaj'], aisle: 'meat' },
  l7em: { aliases: ['lhem', 'viande', 'meat', 'beef', 'boeuf'], aisle: 'meat' },
  bsla: { aliases: ['bslat', 'oignon', 'oignons', 'onion', 'onions', 'bassla'], aisle: 'produce' },
  thoum: { aliases: ['toum', 'ail', 'garlic'], aisle: 'produce' },
  matecha: { aliases: ['matichat', 'maticha', 'tomate', 'tomates', 'tomato', 'tomatoes'], aisle: 'produce' },
  khyar: { aliases: ['concombre', 'cucumber'], aisle: 'produce' },
  felfla: { aliases: ['poivron', 'pepper', 'bell pepper'], aisle: 'produce' },
  l7amd: { aliases: ['l7amda', 'lhamd', 'citron', 'lemon', '7amd'], aisle: 'produce' },
  '9sbor': { aliases: ['qsbor', 'coriandre', 'coriander', 'cilantro'], aisle: 'produce' },
  ma3dnous: { aliases: ['maadnous', 'persil', 'parsley'], aisle: 'produce' },
  zitoun: { aliases: ['olive', 'olives', 'zitoune'], aisle: 'pantry' },
  bid: { aliases: ['bida', 'bidat', 'oeuf', 'oeufs', 'egg', 'eggs'], aisle: 'dairy' },
  zbda: { aliases: ['beurre', 'butter'], aisle: 'dairy' },
  smen: { aliases: ['smene', 'beurre rance'], aisle: 'dairy' },
  l7lib: { aliases: ['lhlib', 'lait', 'milk'], aisle: 'dairy' },
  lmel7: { aliases: ['mel7', 'sel', 'salt'], aisle: 'spices' },
  libzar: { aliases: ['bzar', 'poivre', 'black pepper'], aisle: 'spices' },
  kamoun: { aliases: ['cumin'], aisle: 'spices' },
  l9rfa: { aliases: ['qrfa', 'cannelle', 'cinnamon'], aisle: 'spices' },
  skinjbir: { aliases: ['zenjbil', 'gingembre', 'ginger'], aisle: 'spices' },
  kharqoum: { aliases: ['curcuma', 'turmeric'], aisle: 'spices' },
  zafran: { aliases: ['safran', 'saffron'], aisle: 'spices' },
  'ras l7anout': { aliases: ['ras el hanout', 'ras lhanout'], aisle: 'spices' },
  zit: { aliases: ['zit l3oud', 'huile', 'huile d olive', 'oil', 'olive oil'], aisle: 'pantry' },
  sokkar: { aliases: ['sucre', 'sugar', 'sokkar glace'], aisle: 'pantry' },
  louz: { aliases: ['amande', 'amandes', 'almond', 'almonds'], aisle: 'pantry' },
  zbib: { aliases: ['raisin sec', 'raisins secs', 'raisins'], aisle: 'pantry' },
  "cha3riya": { aliases: ['chaariya', 'vermicelle', 'vermicelli'], aisle: 'pantry' },
  wr9a: { aliases: ['warqa', 'feuille de brick', 'brick', 'pastry sheets', 'filo'], aisle: 'pantry' },
  khobz: { aliases: ['pain', 'bread'], aisle: 'pantry' }
};

/** Ingrédients toujours disponibles : jamais ajoutés à la liste de courses. */
const STAPLES = new Set(['lma', 'eau', 'water']);

/** Mots vides : quantités, unités et liaisons ("2 m3al9 dyal ..."). */
const NOISE = new Set([
  'g', 'kg', 'ml', 'l', 'cl', 'm3l9a', 'm3al9', 'kbira', 'sghira', 'kas', 'kisan', 'qbsa', '7zma', 'fsas', 'fass',
  'chwiya', 'dyal', 'w', 'b', 'f', 'kamla', 'beldi', 'beldiya', 'mhrous', 'mfrom', 'm9tt3', 'mdwwba', 'm9li', 'mkhlot',
  'de', 'du', 'des', 'la', 'le', 'les', 'of', 'the', 'a', 'cup', 'tbsp', 'tsp', 'pinch'
]);

const ALIAS_TO_CANONICAL = new Map<string, string>();
for (const [canonical, entry] of Object.entries(DICTIONARY)) {
  ALIAS_TO_CANONICAL.set(canonical, canonical);
  entry.aliases.forEach((alias) => ALIAS_TO_CANONICAL.set(alias, canonical));
}

/** Recherche floue dans tous les synonymes connus (ex : "tomatos" -> "tomatoes" -> "matecha"). */
const ALIAS_FUSE = new Fuse([...ALIAS_TO_CANONICAL.keys()], { threshold: 0.25, includeScore: true });

/** "2 Fsas dyal Thoum" -> "thoum" ; "huile d'olive" -> "zit". */
export function normalize(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[(),.'’/]/g, ' ')
    .replace(/\b\d+([.,]\d+)?\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Synonyme exact sur l'expression complète (ex : "ras el hanout"), puis mot par mot.
  if (ALIAS_TO_CANONICAL.has(cleaned)) return ALIAS_TO_CANONICAL.get(cleaned)!;
  const words = cleaned.split(' ').filter((w) => w && !NOISE.has(w));
  const joined = words.join(' ');
  if (ALIAS_TO_CANONICAL.has(joined)) return ALIAS_TO_CANONICAL.get(joined)!;
  for (const word of words) {
    if (ALIAS_TO_CANONICAL.has(word)) return ALIAS_TO_CANONICAL.get(word)!;
  }
  return joined || cleaned;
}

export function isStaple(ingredient: string): boolean {
  return STAPLES.has(normalize(ingredient));
}

export function aisleOf(ingredient: string): Aisle {
  return DICTIONARY[normalize(ingredient)]?.aisle ?? 'other';
}

export interface RecipeMatch {
  /** Pourcentage d'ingrédients déjà disponibles (0-100). */
  percent: number;
  have: string[];
  missing: string[];
}

/** Compare le garde-manger aux ingrédients d'une recette. */
export function matchRecipe(pantry: string[], ingredients: string[]): RecipeMatch {
  const relevant = ingredients.filter((i) => !isStaple(i));
  if (!relevant.length) return { percent: 0, have: [], missing: [] };

  const items = relevant.map((label) => ({ label, key: normalize(label) }));
  const pantryKeys = new Set(pantry.map(resolvePantryItem).filter(Boolean));

  // 1. Correspondance exacte sur le mot canonique (fiable : "zit" ne matche pas "zitoun").
  const matched = new Set(items.filter((i) => pantryKeys.has(i.key)).map((i) => i.label));

  // 2. Mots inconnus du dictionnaire : recherche floue stricte sur les ingrédients restants.
  const unknown = [...pantryKeys].filter((k) => !DICTIONARY[k]);
  if (unknown.length) {
    const fuse = new Fuse(items.filter((i) => !matched.has(i.label)), { keys: ['key'], threshold: 0.2 });
    unknown.forEach((k) => fuse.search(k).forEach((r) => matched.add(r.item.label)));
  }

  const have = relevant.filter((i) => matched.has(i));
  const missing = relevant.filter((i) => !matched.has(i));
  return { percent: Math.round((have.length / relevant.length) * 100), have, missing };
}

/** Ramène une saisie libre au mot canonique, en tolérant les fautes de frappe. */
export function resolvePantryItem(raw: string): string {
  const key = normalize(raw);
  if (!key || DICTIONARY[key]) return key;
  const best = ALIAS_FUSE.search(key)[0];
  return best && (best.score ?? 1) <= 0.25 ? ALIAS_TO_CANONICAL.get(best.item)! : key;
}

/** Suggestions affichées sous le champ du garde-manger. */
export const PANTRY_SUGGESTIONS = ['djaj', 'bsla', 'thoum', 'matecha', 'l7amd', 'zit l3oud', 'lmel7', 'kamoun', 'louz', 'bid', 'zbda', 'sokkar'];
