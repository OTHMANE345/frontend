import { Injectable, effect, inject, signal } from '@angular/core';
import { TokenService } from '../../../core/services/token.service';
import { Aisle } from '../utils/ingredient-matcher';

export interface CustomItem {
  id: string;
  label: string;
  aisle: Aisle;
}

interface KitchenState {
  pantry: string[];
  selectedRecipeIds: string[];
  /** Clés (normalisées) des articles déjà achetés. */
  bought: string[];
  customItems: CustomItem[];
}

const EMPTY: KitchenState = { pantry: [], selectedRecipeIds: [], bought: [], customItems: [] };

/**
 * État de la "Kitchen Intelligence", sauvegardé automatiquement dans le navigateur (par utilisateur).
 * Fourni au niveau du composant : la clé de stockage suit l'utilisateur connecté.
 */
@Injectable()
export class KitchenStoreService {
  private readonly key = `kitchen:${inject(TokenService).getUser()?.email ?? 'anonymous'}`;
  private readonly state = signal<KitchenState>(this.read());

  readonly pantry = () => this.state().pantry;
  readonly selectedRecipeIds = () => this.state().selectedRecipeIds;
  readonly bought = () => this.state().bought;
  readonly customItems = () => this.state().customItems;

  constructor() {
    effect(() => {
      try {
        localStorage.setItem(this.key, JSON.stringify(this.state()));
      } catch {
        /* stockage indisponible : l'état reste en mémoire */
      }
    });
  }

  addPantryItem(item: string): void {
    const value = item.trim();
    if (!value || this.state().pantry.some((p) => p.toLowerCase() === value.toLowerCase())) return;
    this.patch({ pantry: [...this.state().pantry, value] });
  }

  removePantryItem(item: string): void {
    this.patch({ pantry: this.state().pantry.filter((p) => p !== item) });
  }

  toggleRecipe(id: string): void {
    const ids = this.state().selectedRecipeIds;
    this.patch({ selectedRecipeIds: ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id] });
  }

  toggleBought(key: string): void {
    const bought = this.state().bought;
    this.patch({ bought: bought.includes(key) ? bought.filter((x) => x !== key) : [...bought, key] });
  }

  addCustomItem(label: string, aisle: Aisle): void {
    const value = label.trim();
    if (!value) return;
    this.patch({ customItems: [...this.state().customItems, { id: crypto.randomUUID(), label: value, aisle }] });
  }

  removeCustomItem(id: string): void {
    this.patch({ customItems: this.state().customItems.filter((c) => c.id !== id) });
  }

  clearList(): void {
    this.patch({ selectedRecipeIds: [], bought: [], customItems: [] });
  }

  private patch(partial: Partial<KitchenState>): void {
    this.state.update((s) => ({ ...s, ...partial }));
  }

  private read(): KitchenState {
    try {
      const parsed = JSON.parse(localStorage.getItem(this.key) ?? 'null') as Partial<KitchenState> | null;
      if (!parsed) return { ...EMPTY };
      const arr = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
      return {
        pantry: arr(parsed.pantry),
        selectedRecipeIds: arr(parsed.selectedRecipeIds),
        bought: arr(parsed.bought),
        customItems: Array.isArray(parsed.customItems) ? parsed.customItems : []
      };
    } catch {
      return { ...EMPTY };
    }
  }
}
