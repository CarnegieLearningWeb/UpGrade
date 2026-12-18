import { Component, ChangeDetectionStrategy } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import {
  CommonPageComponent,
  CommonRootPageHeaderComponent,
} from '../../../../../shared-standalone-component-lib/components';
import { DOCUMENTATION_URL } from '../../../../../shared/constants/learn-more-links.constants';

/**
 * Embeds the GitBook documentation site so it can be read without leaving the app.
 * Note! GitBook's CSP (`frame-ancestors https:`) only allows this from an https origin.
 * So in localhost if you want to see it, launch w/ `yarn launch:ssl` (or just the frontend w/ `yarn frontend start:ssl`)
 */
@Component({
  selector: 'app-documentation-root-page',
  template: `
    <app-common-page>
      <!-- header -->
      <app-common-root-page-header
        title="documentation.main-heading.text"
        subtitle="documentation.sub-heading.text"
        header
      >
        <a subtitle [href]="documentationUrl" target="_blank" rel="noopener noreferrer">{{ documentationUrl }}</a>
      </app-common-root-page-header>
      <!-- content -->
      <div class="documentation-frame-container" content>
        <iframe class="documentation-frame" [src]="documentationFrameUrl" title="UpGrade documentation"></iframe>
      </div>
    </app-common-page>
  `,
  styles: `
    .documentation-frame-container {
      padding-bottom: 32px;
    }

    .documentation-frame {
      display: block;
      width: 100%;
      height: calc(100vh - 144px);
      border: 1px solid var(--light-grey-2);
      border-radius: 4px;
    }
  `,
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonPageComponent, CommonRootPageHeaderComponent],
})
export class DocumentationRootPageComponent {
  readonly documentationUrl = DOCUMENTATION_URL;
  readonly documentationFrameUrl: SafeResourceUrl;

  constructor(sanitizer: DomSanitizer) {
    this.documentationFrameUrl = sanitizer.bypassSecurityTrustResourceUrl(DOCUMENTATION_URL);
  }
}
