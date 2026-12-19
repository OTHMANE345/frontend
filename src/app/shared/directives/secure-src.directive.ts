import { DestroyRef, Directive, ElementRef, effect, inject, input, output } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Subscription } from 'rxjs';

/**
 * Charge une image protégée par JWT.
 * Une balise <img src> ne peut pas envoyer le header Authorization : on télécharge donc le fichier
 * via HttpClient (l'intercepteur ajoute le token), puis on l'affiche via une URL "blob:".
 *
 *   <img [appSecureSrc]="coverUrl" alt="..." (loadFailed)="showPlaceholder = true" />
 */
@Directive({
  selector: 'img[appSecureSrc]',
  standalone: true
})
export class SecureSrcDirective {
  readonly appSecureSrc = input<string | null>(null);
  readonly loadFailed = output<void>();

  private readonly http = inject(HttpClient);
  private readonly el = inject<ElementRef<HTMLImageElement>>(ElementRef);
  private objectUrl: string | null = null;
  private subscription?: Subscription;

  constructor() {
    effect(() => this.load(this.appSecureSrc()), { allowSignalWrites: true });
    inject(DestroyRef).onDestroy(() => {
      this.subscription?.unsubscribe();
      this.revoke();
    });
  }

  private load(url: string | null): void {
    this.subscription?.unsubscribe();
    this.revoke();
    this.el.nativeElement.removeAttribute('src');
    if (!url) return;

    this.subscription = this.http.get(url, { responseType: 'blob' }).subscribe({
      next: (blob) => {
        this.objectUrl = URL.createObjectURL(blob);
        this.el.nativeElement.src = this.objectUrl;
      },
      error: () => {
        this.loadFailed.emit();
      }
    });
  }

  private revoke(): void {
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
  }
}
