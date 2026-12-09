import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { API_ENDPOINTS } from '../api-endpoints.constants';

@Injectable({
  providedIn: 'root',
})
export class VersionService {
  private version$?: Promise<string>;

  constructor(private readonly http: HttpClient) {}

  /** Requests the server version once and shares the result with all callers. */
  getVersion(): Promise<string> {
    if (!this.version$) {
      this.version$ = firstValueFrom(this.http.get<string>(API_ENDPOINTS.getVersion)).catch((error) => {
        this.version$ = undefined;
        throw error;
      });
    }
    return this.version$;
  }
}
