import { HttpClient } from '@angular/common/http';
import { of } from 'rxjs';
import { VersionService } from './version.service';
import { API_ENDPOINTS } from '../api-endpoints.constants';

class MockHTTPClient {
  get = jest.fn().mockReturnValue(of());
  post = jest.fn().mockReturnValue(of());
  delete = jest.fn().mockReturnValue(of());
  put = jest.fn().mockReturnValue(of());
}

describe('VersionService', () => {
  let service: VersionService;
  let mockHttpClient: any;

  beforeEach(() => {
    mockHttpClient = new MockHTTPClient();
    service = new VersionService(mockHttpClient as HttpClient);
  });

  describe('getVersion', () => {
    it('should request and return the server version', async () => {
      mockHttpClient.get.mockReturnValue(of('6.8.0'));

      await expect(service.getVersion()).resolves.toBe('6.8.0');
      expect(mockHttpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.getVersion);
    });

    it('should request the version only once and share the cached result', async () => {
      mockHttpClient.get.mockReturnValue(of('6.8.0'));

      const [first, second] = await Promise.all([service.getVersion(), service.getVersion()]);
      await service.getVersion();

      expect(mockHttpClient.get).toHaveBeenCalledTimes(1);
      expect(first).toBe('6.8.0');
      expect(second).toBe('6.8.0');
    });
  });
});
