/** Types alignés sur les DTO du backend (com.book.dto.cookbook). */

export type Cuisine =
  | 'ITALIAN' | 'FRENCH' | 'MOROCCAN' | 'MEDITERRANEAN' | 'MIDDLE_EASTERN'
  | 'ASIAN' | 'MEXICAN' | 'AMERICAN' | 'INDIAN' | 'PASTRY' | 'OTHER';
export type Difficulty = 'HOME_COOK' | 'ENTHUSIAST' | 'PROFESSIONAL';
export type Currency = 'USD' | 'EUR' | 'MAD';
export type CookBookStatus = 'DRAFT' | 'PUBLISHED';

export interface Option<T> {
  value: T;
  label: string;
}

export const CUISINE_OPTIONS: readonly Option<Cuisine>[] = [
  { value: 'ITALIAN', label: 'Italian' },
  { value: 'FRENCH', label: 'French' },
  { value: 'MOROCCAN', label: 'Moroccan' },
  { value: 'MEDITERRANEAN', label: 'Mediterranean' },
  { value: 'MIDDLE_EASTERN', label: 'Middle Eastern' },
  { value: 'ASIAN', label: 'Asian' },
  { value: 'MEXICAN', label: 'Mexican' },
  { value: 'AMERICAN', label: 'American' },
  { value: 'INDIAN', label: 'Indian' },
  { value: 'PASTRY', label: 'Pastry & Baking' },
  { value: 'OTHER', label: 'Other' }
];

export const DIFFICULTY_OPTIONS: readonly Option<Difficulty>[] = [
  { value: 'HOME_COOK', label: 'Home Cook' },
  { value: 'ENTHUSIAST', label: 'Enthusiast' },
  { value: 'PROFESSIONAL', label: 'Professional' }
];

export const CURRENCY_OPTIONS: readonly Option<Currency>[] = [
  { value: 'USD', label: 'USD ($)' },
  { value: 'EUR', label: 'EUR (€)' },
  { value: 'MAD', label: 'MAD (DH)' }
];

export const SORT_OPTIONS: readonly Option<string>[] = [
  { value: 'createdAt,desc', label: 'Newest first' },
  { value: 'createdAt,asc', label: 'Oldest first' },
  { value: 'title,asc', label: 'Title A–Z' },
  { value: 'price,asc', label: 'Price: low to high' },
  { value: 'price,desc', label: 'Price: high to low' }
];

/** Libellé lisible d'une valeur d'énumération. */
export function labelOf<T>(options: readonly Option<T>[], value: T | null | undefined): string {
  return options.find((o) => o.value === value)?.label ?? '';
}

export interface CookBookSummary {
  id: string;
  title: string;
  author: string;
  cuisine: Cuisine;
  difficulty: Difficulty;
  price: number;
  currency: Currency;
  status: CookBookStatus;
  hasCover: boolean;
  stepCount: number;
  /** Moyenne des avis (1 décimale) ; null si aucun avis. */
  ratingAverage: number | null;
  ratingCount: number;
  createdAt: string;
  updatedAt: string | null;
}

export interface Step {
  id: string;
  position: number;
  instruction: string;
  timerMinutes: number | null;
  ingredients: string[];
  hasImage: boolean;
}

export interface CookBookDetail extends Omit<CookBookSummary, 'stepCount'> {
  description: string | null;
  tags: string[];
  drmProtected: boolean;
  pdfFileName: string | null;
  pdfSize: number | null;
  steps: Step[];
  /** true si l'utilisateur connecté est l'auteur du cookbook. */
  mine: boolean;
}

export interface CreateCookBookPayload {
  title: string;
  author: string;
  description: string | null;
  cuisine: Cuisine;
  difficulty: Difficulty;
  price: number;
  currency: Currency;
  tags: string[];
  drmProtected: boolean;
}

export interface StepPayload {
  /** null = nouvelle étape */
  id: string | null;
  instruction: string;
  timerMinutes: number | null;
  ingredients: string[];
}

export interface CookBookQuery {
  search?: string | null;
  cuisine?: Cuisine | null;
  status?: CookBookStatus | null;
  page: number;
  size: number;
  sort: string;
}

/** Événement d'upload : progression (0-100) puis résultat final. */
export type UploadEvent<T> =
  | { type: 'progress'; percent: number }
  | { type: 'done'; result: T };
