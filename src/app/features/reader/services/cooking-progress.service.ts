import { Injectable, inject } from '@angular/core';
import { TokenService } from '../../../core/services/token.service';
import { CookingProgress, EMPTY_PROGRESS } from '../models/cooking-progress.model';

/**
 * Sauvegarde la progression de cuisson dans le localStorage, par utilisateur et par cookbook :
 * on peut fermer l'onglet et reprendre à la même étape.
 */
@Injectable({ providedIn: 'root' })
export class CookingProgressService {
  private readonly tokenService = inject(TokenService);

  load(bookId: string): CookingProgress {
    try {
      const raw = localStorage.getItem(this.key(bookId));
      if (!raw) return { ...EMPTY_PROGRESS };
      const parsed = JSON.parse(raw) as Partial<CookingProgress>;
      // Données potentiellement corrompues ou d'une ancienne version : on valide chaque champ.
      return {
        currentIndex: Number.isInteger(parsed.currentIndex) ? parsed.currentIndex! : -1,
        completedStepIds: Array.isArray(parsed.completedStepIds) ? parsed.completedStepIds : [],
        checkedIngredients:
          parsed.checkedIngredients && typeof parsed.checkedIngredients === 'object' ? parsed.checkedIngredients : {},
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : ''
      };
    } catch {
      return { ...EMPTY_PROGRESS };
    }
  }

  save(bookId: string, progress: CookingProgress): void {
    try {
      localStorage.setItem(this.key(bookId), JSON.stringify({ ...progress, updatedAt: new Date().toISOString() }));
    } catch {
      // Stockage plein ou désactivé (navigation privée) : la progression ne sera simplement pas conservée.
    }
  }

  clear(bookId: string): void {
    localStorage.removeItem(this.key(bookId));
  }

  private key(bookId: string): string {
    return `cooking_progress:${this.tokenService.getUser()?.email ?? 'anonymous'}:${bookId}`;
  }
}
