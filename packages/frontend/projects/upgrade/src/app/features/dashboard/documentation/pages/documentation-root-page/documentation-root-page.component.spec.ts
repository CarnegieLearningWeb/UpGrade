import { ChangeDetectorRef, SecurityContext } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DomSanitizer } from '@angular/platform-browser';
import { VersionService } from '../../../../../core/version/version.service';
import { DocumentationRootPageComponent } from './documentation-root-page.component';

describe('DocumentationRootPageComponent', () => {
  it.each(['6.8.0', '6.8.12-beta.1'])('uses the same versioned URL for version %s', async (version) => {
    TestBed.configureTestingModule({
      providers: [
        { provide: VersionService, useValue: { getVersion: jest.fn().mockResolvedValue(version) } },
        { provide: ChangeDetectorRef, useValue: { markForCheck: jest.fn() } },
      ],
    });
    const sanitizer = TestBed.inject(DomSanitizer);
    const component = new DocumentationRootPageComponent(
      sanitizer,
      TestBed.inject(VersionService),
      TestBed.inject(ChangeDetectorRef)
    );

    await component.ngOnInit();

    expect(component.documentationUrl).toBe('https://upgrade-platform.gitbook.io/upgrade-documentation/6.8');
    expect(sanitizer.sanitize(SecurityContext.RESOURCE_URL, component.documentationFrameUrl)).toBe(
      component.documentationUrl
    );
  });
});
