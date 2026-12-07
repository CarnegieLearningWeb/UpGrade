import { Component, Inject, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { AuthService } from '../../../core/auth/auth.service';
import { VersionService } from '../../../core/version/version.service';
import { ENV, Environment } from '../../../../environments/environment-types';

@Component({
  selector: 'app-dashboard-root',
  templateUrl: './dashboard-root.component.html',
  styleUrls: ['./dashboard-root.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class DashboardRootComponent implements OnInit {
  isLoggedIn$ = this.authService.isLoggedIn$;
  currentUser$ = this.authService.currentUser$;
  serverVersion = '';
  routeLinks = [
    {
      path: ['/home'],
      text: 'global.experiment.title',
      iconType: 'assignment',
    },
    {
      path: ['/featureflags'],
      text: 'feature-flags.title.text',
      iconType: 'toggle_on',
    },
    {
      path: ['/participants'],
      text: 'global.experiment-user.title',
      iconType: 'supervisor_account',
    },
    {
      path: ['/segments'],
      text: 'global.segments.title',
      iconType: 'group',
    },
    {
      path: ['/logs'],
      text: 'global.logs.title',
      iconType: 'list',
    },
    {
      path: ['/docs'],
      text: 'global.documentation.title',
      iconType: 'menu_book',
    },
  ];

  constructor(private authService: AuthService, private versionService: VersionService) {}

  logout() {
    this.authService.setRedirectionUrl('/home');
    this.authService.authLogout();
  }

  async ngOnInit() {
    this.serverVersion = 'v' + (await this.versionService.getVersion());
  }
}
