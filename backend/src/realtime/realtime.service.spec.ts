import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { take, toArray } from 'rxjs';
import { RealtimeService } from './realtime.service';

describe('RealtimeService', () => {
  let service: RealtimeService;
  let jwtService: { sign: jest.Mock };

  beforeEach(() => {
    const config = {
      get: jest.fn((_k: string, def: string) => def),
    } as unknown as ConfigService;
    jwtService = { sign: jest.fn().mockReturnValue('cent-jwt') };
    service = new RealtimeService(config, jwtService as unknown as JwtService);
  });

  it('signs 12h Centrifugo connection token', () => {
    expect(service.createConnectionToken('u1')).toBe('cent-jwt');
    expect(jwtService.sign).toHaveBeenCalledWith(
      { sub: 'u1' },
      expect.objectContaining({ expiresIn: '12h' }),
    );
  });

  it('emits initial connected event and subsequent published domain events to SSE subscribers', async () => {
    const fetchSpy = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue({ ok: true, text: async () => '' } as Response);

    const collectedPromise = service
      .getEventStream()
      .pipe(take(2), toArray())
      .toPromise();

    await service.publishCompanyEvent('purchase.created', { purchaseId: 'p1' });
    const events = await collectedPromise;

    expect(events).toHaveLength(2);
    expect((events?.[0].data as { event: string }).event).toBe('connected');
    expect((events?.[1].data as { event: string; purchaseId: string }).event).toBe('purchase.created');
    expect((events?.[1].data as { purchaseId: string }).purchaseId).toBe('p1');

    fetchSpy.mockRestore();
  });
});
