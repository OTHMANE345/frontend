import { aisleOf, matchRecipe, normalize, resolvePantryItem } from './ingredient-matcher';

describe('ingredient-matcher', () => {
  it('normalise quantités, unités et synonymes', () => {
    expect(normalize('4 fsas dyal thoum')).toBe('thoum');
    expect(normalize('4 m3al9 zit l3oud')).toBe('zit');
    expect(normalize('1 djaja beldiya')).toBe('djaj');
    expect(normalize('8 bidat')).toBe('bid');
    expect(normalize("Huile d'olive")).toBe('zit');
  });

  it('tolère les fautes de frappe', () => {
    expect(resolvePantryItem('tomatos')).toBe('matecha');
    expect(resolvePantryItem('Poulet')).toBe('djaj');
  });

  it("ne confond pas l'huile et les olives", () => {
    const result = matchRecipe(['zit'], ['4 m3al9 zit l3oud', '150 g zitoun 7mer']);
    expect(result.have).toEqual(['4 m3al9 zit l3oud']);
    expect(result.missing).toEqual(['150 g zitoun 7mer']);
    expect(result.percent).toBe(50);
  });

  it('ignore l’eau et classe par rayon', () => {
    expect(matchRecipe([], ['1 kas dyal lma', '2 bslat']).missing).toEqual(['2 bslat']);
    expect(aisleOf('1 djaja beldiya')).toBe('meat');
    expect(aisleOf('1 m3l9a kamoun')).toBe('spices');
  });
});
