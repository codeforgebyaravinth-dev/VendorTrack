import { Injectable, Logger, MessageEvent } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { concat, interval, map, merge, Observable, of, Subject } from 'rxjs';

export type RealtimeEventType =
  | 'purchase.created'
  | 'purchase.updated'
  | 'purchase.deleted'
  | 'order.created'
  | 'order.received'
  | 'order.updated'
  | 'catalog.updated'
  | 'attachment.created'
  | 'user.updated'
  | 'import.completed'
  | 'backup.restored';

export interface RealtimeDomainPayload {
  event: RealtimeEventType | 'connected' | 'ping';
  timestamp: string;
  [key: string]: unknown;
}

@Injectable()
export class RealtimeService {
  private readonly logger = new Logger(RealtimeService.name);
  private readonly apiUrl: string;
  private readonly apiKey: string;
  private readonly hmacSecret: string;
  private readonly stream$ = new Subject<RealtimeDomainPayload>();

  constructor(
    private readonly config: ConfigService,
    private readonly jwtService: JwtService,
  ) {
    this.apiUrl = this.config.get<string>(
      'CENTRIFUGO_API_URL',
      'http://localhost:8000/api',
    );
    this.apiKey = this.config.get<string>('CENTRIFUGO_API_KEY', '');
    this.hmacSecret = this.config.get<string>(
      'CENTRIFUGO_TOKEN_HMAC_SECRET_KEY',
      'dev_centrifugo_hmac_secret_change_in_prod_32chars',
    );
  }

  /**
   * Generates a short-lived Centrifugo connection JWT for an authenticated user.
   */
  createConnectionToken(userId: string): string {
    return this.jwtService.sign(
      { sub: userId },
      { secret: this.hmacSecret, expiresIn: '12h' },
    );
  }

  /**
   * Same-origin SSE fallback stream so Live Sync works even behind single-port proxies/Codespaces.
   */
  getEventStream(): Observable<MessageEvent> {
    const initial$ = of<MessageEvent>({
      data: {
        event: 'connected',
        timestamp: new Date().toISOString(),
      } satisfies RealtimeDomainPayload,
    });

    const events$ = this.stream$
      .asObservable()
      .pipe(map((data): MessageEvent => ({ data })));

    const heartbeat$ = interval(25000).pipe(
      map(
        (): MessageEvent => ({
          data: {
            event: 'ping',
            timestamp: new Date().toISOString(),
          } satisfies RealtimeDomainPayload,
        }),
      ),
    );

    return concat(initial$, merge(events$, heartbeat$));
  }

  /**
   * Publishes a company-wide domain event after a database transaction succeeds.
   */
  async publishCompanyEvent(
    event: RealtimeEventType,
    payload: Record<string, unknown>,
  ): Promise<void> {
    const data: RealtimeDomainPayload = {
      event,
      timestamp: new Date().toISOString(),
      ...payload,
    };

    this.stream$.next(data);

    if (!this.apiKey) {
      return;
    }

    try {
      const response = await fetch(`${this.apiUrl}/publish`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': this.apiKey,
        },
        body: JSON.stringify({
          channel: 'company:updates',
          data,
        }),
      });

      if (!response.ok) {
        const text = await response.text();
        this.logger.warn(
          `Centrifugo publish returned ${response.status}: ${text}`,
        );
      }
    } catch (err) {
      this.logger.warn(
        `Centrifugo publish failed (${event}): ${(err as Error).message}`,
      );
    }
  }
}
