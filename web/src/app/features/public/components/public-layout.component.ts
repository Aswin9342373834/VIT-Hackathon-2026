import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { LanguageService } from '../../../core/services/language.service';

@Component({
  selector: 'app-public-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './public-layout.component.html',
})
export class PublicLayoutComponent {
  readonly language = inject(LanguageService);
  readonly appName = environment.appName;
  readonly tagline = environment.tagline;
  readonly mobileMenuOpen = signal(false);

  readonly navLinks = computed(() => {
    const t = this.language.dict();
    return [
      { label: t['navHome'], path: '/' },
      { label: t['navAbout'], path: '/about' },
      { label: t['navFeatures'], path: '/features' },
      { label: t['navHowItWorks'], path: '/how-it-works' },
      { label: t['navContact'], path: '/contact' },
    ];
  });

  toggleMobileMenu(): void {
    this.mobileMenuOpen.update((v) => !v);
  }

  closeMobileMenu(): void {
    this.mobileMenuOpen.set(false);
  }
}
