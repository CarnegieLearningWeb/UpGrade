import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';

/**
 * Takes a title and subtitle and displays them in a header in a common root page.
 *
 * Example usage:
 *
 * ```
 * <app-common-root-page-header [title]="title" [subtitle]="subtitle"></app-common-root-page-header>
 * ```
 *
 * Content with a **subtitle** attribute is appended after the subtitle text, e.g. a link:
 *
 * ```
 * <app-common-root-page-header [title]="title" [subtitle]="subtitle">
 *   <a subtitle href="https://example.com">https://example.com</a>
 * </app-common-root-page-header>
 * ```
 */
@Component({
  selector: 'app-common-root-page-header',
  imports: [TranslateModule],
  templateUrl: './common-root-page-header.component.html',
  styleUrl: './common-root-page-header.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommonRootPageHeaderComponent {
  @Input() title!: string;
  @Input() subtitle!: string;
}
