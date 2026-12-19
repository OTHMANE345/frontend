/** Progression d'un lecteur dans une recette (sauvegardée localement). */
export interface CookingProgress {
  /** -1 = écran de présentation, sinon index de l'étape affichée. */
  currentIndex: number;
  /** Ids des étapes marquées comme terminées. */
  completedStepIds: string[];
  /** Ingrédients cochés, par id d'étape. */
  checkedIngredients: Record<string, string[]>;
  updatedAt: string;
}

export const EMPTY_PROGRESS: CookingProgress = {
  currentIndex: -1,
  completedStepIds: [],
  checkedIngredients: {},
  updatedAt: ''
};
