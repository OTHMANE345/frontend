import { Component, Input } from '@angular/core';
import { AuthFooterComponent } from '../auth-footer/auth-footer.component';
import { AuthNavbarComponent } from '../auth-navbar/auth-navbar.component';

/**
 * Mise en page commune aux écrans d'authentification (design "Heirloom Kitchen") :
 *  - layout "card"  : carte centrée (Login, Verify OTP)
 *  - layout "split" : plein écran, moitié visuel / moitié formulaire + navbar (Sign Up)
 * Le formulaire de la page est projeté via <ng-content>.
 */
@Component({
  selector: 'app-auth-shell',
  standalone: true,
  imports: [AuthNavbarComponent, AuthFooterComponent],
  templateUrl: './auth-shell.component.html',
  styleUrl: './auth-shell.component.css'
})
export class AuthShellComponent {
  @Input() layout: 'card' | 'split' = 'card';
  @Input() panelTheme: 'warm' | 'photo' = 'warm';
  @Input() panelTitle = 'Heirloom Kitchen';
  @Input() panelText = '';
  @Input() showNavbar = false;
}
