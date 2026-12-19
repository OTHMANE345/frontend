import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../../auth/services/auth.service';
import { IconComponent } from '../../../../shared/ui/icon/icon.component';

/** Mise en page "Publisher Studio" : barre latérale + contenu (route parente des pages cookbook). */
@Component({
  selector: 'app-studio-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './studio-shell.component.html',
  styleUrl: './studio-shell.component.css'
})
export class StudioShellComponent {
  private readonly authService = inject(AuthService);

  protected readonly user = this.authService.currentUser;
  protected readonly initials = computed(() =>
    (this.user()?.fullName ?? '?')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('')
  );

  logout(): void {
    this.authService.logout();
  }
}
