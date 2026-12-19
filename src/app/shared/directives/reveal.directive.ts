import { Directive, ElementRef, OnDestroy, OnInit, inject } from '@angular/core';

/**
 * Fait apparaître l'élément en douceur quand il entre dans l'écran (IntersectionObserver).
 * Respecte "prefers-reduced-motion" : aucune animation si l'utilisateur l'a désactivée.
 */
@Directive({ selector: '[appReveal]', standalone: true })
export class RevealDirective implements OnInit, OnDestroy {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  private observer?: IntersectionObserver;

  ngOnInit(): void {
    const node = this.el.nativeElement;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
    node.classList.add('reveal');
    this.observer = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        if (e.isIntersecting) {
          node.classList.add('revealed');
          this.observer?.disconnect();
        }
      }),
      { threshold: 0.15 }
    );
    this.observer.observe(node);
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }
}
