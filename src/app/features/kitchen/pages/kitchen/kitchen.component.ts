import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, map, of, startWith } from 'rxjs';
import { CatalogService, RecipeIngredients } from '../../../reader/services/catalog.service';
import { DIFFICULTY_OPTIONS, labelOf } from '../../../cookbook/models/cookbook.model';
import { KitchenStoreService } from '../../services/kitchen-store.service';
import { AISLE_LABELS, Aisle, PANTRY_SUGGESTIONS, aisleOf, matchRecipe, normalize, RecipeMatch } from '../../utils/ingredient-matcher';
import { IconComponent } from '../../../../shared/ui/icon/icon.component';
import { SecureSrcDirective } from '../../../../shared/directives/secure-src.directive';
import { DurationPipe } from '../../../../shared/pipes/duration.pipe';
import { ToastService } from '../../../../shared/ui/toast/toast.service';
import { extractErrorMessage } from '../../../../core/utils/http-error.util';

interface Recommendation {
  recipe: RecipeIngredients;
  match: RecipeMatch;
}

interface ShoppingItem {
  key: string;
  label: string;
  aisle: Aisle;
  recipes: string[];
  customId?: string;
}

type IndexState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; recipes: RecipeIngredients[] };

const AISLE_ORDER: Aisle[] = ['produce', 'meat', 'dairy', 'spices', 'pantry', 'other'];

/**
 * Kitchen Intelligence : le lecteur indique ce qu'il a chez lui,
 * l'application recommande les recettes réalisables et génère la liste de courses manquante.
 */
@Component({
  selector: 'app-kitchen',
  standalone: true,
  imports: [FormsModule, RouterLink, IconComponent, SecureSrcDirective, DurationPipe],
  providers: [KitchenStoreService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './kitchen.component.html',
  styleUrls: ['../../../cookbook/styles/studio.css', './kitchen.component.css']
})
export class KitchenComponent {
  private readonly catalogService = inject(CatalogService);
  private readonly toast = inject(ToastService);
  protected readonly store = inject(KitchenStoreService);

  protected readonly suggestions = PANTRY_SUGGESTIONS;
  protected readonly aisleLabels = AISLE_LABELS;
  protected readonly aisles = AISLE_ORDER;
  protected readonly pantryInput = signal('');
  protected readonly customLabel = signal('');
  protected readonly customAisle = signal<Aisle>('produce');

  protected readonly index = toSignal(
    this.catalogService.pantryIndex().pipe(
      map((recipes): IndexState => ({ status: 'ready', recipes })),
      catchError((err) => of<IndexState>({ status: 'error', message: extractErrorMessage(err, 'Unable to load recipes.') })),
      startWith<IndexState>({ status: 'loading' })
    ),
    { initialValue: { status: 'loading' } as IndexState }
  );

  private readonly recipes = computed(() => {
    const s = this.index();
    return s.status === 'ready' ? s.recipes : [];
  });

  /** Recettes triées par pourcentage de correspondance, puis par note. */
  protected readonly recommendations = computed<Recommendation[]>(() =>
    this.recipes()
      .map((recipe) => ({ recipe, match: matchRecipe(this.store.pantry(), recipe.ingredients) }))
      .sort((a, b) => b.match.percent - a.match.percent || (b.recipe.ratingAverage ?? 0) - (a.recipe.ratingAverage ?? 0))
  );

  private readonly selected = computed(() => {
    const ids = new Set(this.store.selectedRecipeIds());
    return this.recommendations().filter((r) => ids.has(r.recipe.id));
  });

  /** Articles manquants des recettes choisies, fusionnés (un article = plusieurs recettes) et rangés par rayon. */
  private readonly shoppingItems = computed<ShoppingItem[]>(() => {
    const byKey = new Map<string, ShoppingItem>();
    for (const { recipe, match } of this.selected()) {
      for (const label of match.missing) {
        const key = normalize(label);
        const existing = byKey.get(key);
        if (existing) existing.recipes.push(recipe.title);
        else byKey.set(key, { key, label, aisle: aisleOf(label), recipes: [recipe.title] });
      }
    }
    for (const custom of this.store.customItems()) {
      byKey.set(`custom:${custom.id}`, { key: `custom:${custom.id}`, label: custom.label, aisle: custom.aisle, recipes: [], customId: custom.id });
    }
    return [...byKey.values()];
  });

  protected readonly groups = computed(() =>
    AISLE_ORDER.map((aisle) => ({ aisle, items: this.shoppingItems().filter((i) => i.aisle === aisle) })).filter((g) => g.items.length)
  );
  protected readonly boughtSet = computed(() => new Set(this.store.bought()));
  protected readonly toBuyCount = computed(() => this.shoppingItems().filter((i) => !this.boughtSet().has(i.key)).length);
  protected readonly atHomeCount = computed(() => new Set(this.selected().flatMap((r) => r.match.have.map(normalize))).size);
  protected readonly savingPercent = computed(() => {
    const total = this.toBuyCount() + this.atHomeCount();
    return total ? Math.round((this.atHomeCount() / total) * 100) : 0;
  });

  // ---------- Garde-manger ----------

  addPantry(value = this.pantryInput()): void {
    value.split(',').forEach((v) => this.store.addPantryItem(v));
    this.pantryInput.set('');
  }

  // ---------- Liste de courses ----------

  isSelected(id: string): boolean {
    return this.store.selectedRecipeIds().includes(id);
  }

  toggleRecipe(rec: Recommendation): void {
    const wasSelected = this.isSelected(rec.recipe.id);
    this.store.toggleRecipe(rec.recipe.id);
    if (!wasSelected) {
      this.toast.success(rec.match.missing.length
        ? `${rec.match.missing.length} missing ingredients added to your list.`
        : 'You already have everything — time to cook!');
    }
  }

  addCustomItem(): void {
    this.store.addCustomItem(this.customLabel(), this.customAisle());
    this.customLabel.set('');
  }

  /** Ouvre le client mail avec la liste (mailto : aucune donnée envoyée à un serveur). */
  emailList(): void {
    const lines = this.groups().flatMap((g) => [
      `${AISLE_LABELS[g.aisle]}:`,
      ...g.items.filter((i) => !this.boughtSet().has(i.key)).map((i) => `  - ${i.label}`),
      ''
    ]);
    const body = encodeURIComponent(`My Heirloom Kitchen shopping list\n\n${lines.join('\n')}`);
    window.location.href = `mailto:?subject=${encodeURIComponent('Shopping list - Heirloom Kitchen')}&body=${body}`;
  }

  /** Impression native du navigateur ("Enregistrer en PDF") : la feuille de style print n'affiche que la liste. */
  printList(): void {
    window.print();
  }

  protected difficultyLabel(r: RecipeIngredients): string {
    return labelOf(DIFFICULTY_OPTIONS, r.difficulty);
  }

  protected coverUrl(r: RecipeIngredients): string | null {
    return r.hasCover ? this.catalogService.coverUrl(r.id) : null;
  }
}
