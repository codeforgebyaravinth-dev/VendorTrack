export const dynamic = 'force-dynamic';

const backendOrigin =
  process.env.INTERNAL_API_ORIGIN || 'http://127.0.0.1:3001';

export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization');
  if (!authHeader) {
    return new Response('Unauthorized', { status: 401 });
  }

  try {
    const upstream = await fetch(`${backendOrigin}/api/v1/realtime/stream`, {
      headers: {
        Authorization: authHeader,
        Accept: 'text/event-stream',
      },
      cache: 'no-store',
      signal: request.signal,
    });

    if (!upstream.ok || !upstream.body) {
      return new Response('Realtime stream unavailable', {
        status: upstream.status || 502,
      });
    }

    return new Response(upstream.body, {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      },
    });
  } catch {
    return new Response('Realtime stream error', { status: 502 });
  }
}
