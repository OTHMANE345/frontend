import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { AuthService } from '../auth/services/auth.service';
import { CatalogService } from '../reader/services/catalog.service';
import { CookBookSummary } from '../cookbook/models/cookbook.model';
import { IconComponent } from '../../shared/ui/icon/icon.component';
import { SecureSrcDirective } from '../../shared/directives/secure-src.directive';
import { RevealDirective } from '../../shared/directives/reveal.directive';

/** Page d'accueil publique : présentation du produit + recettes à la une (catalogue public). */
@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [RouterLink, IconComponent, SecureSrcDirective, RevealDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './landing.component.html',
  styleUrls: ['./landing.component.css', './landing-sections.css']
})
export class LandingComponent {
  private readonly catalogService = inject(CatalogService);
  private readonly authService = inject(AuthService);

  protected readonly user = this.authService.currentUser;
  protected readonly isLoggedIn = this.authService.isAuthenticated();
  protected readonly year = new Date().getFullYear();

  /** Recettes à la une (null pendant le chargement, [] en cas d'erreur). */
  protected readonly featured = toSignal(
    this.catalogService.search({ page: 0, size: 4 }).pipe(
      map((page) => page.content),
      catchError(() => of([] as CookBookSummary[]))
    ),
    { initialValue: null }
  );

  protected coverUrl(book: CookBookSummary): string | null {
    return book.hasCover ? this.catalogService.coverUrl(book.id) : null;
  }
}
