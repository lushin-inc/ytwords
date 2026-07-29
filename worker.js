/*
  YouTube transcript relay
  ------------------------
  Paste this whole file into a Cloudflare Worker and deploy.
  It only forwards requests to youtube.com, so it cannot be used
  as a general purpose open proxy.

  Usage:  https://your-worker.workers.dev/?url=<encoded youtube url>
*/

const ALLOWED = /(^|\.)youtube\.com$/;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Max-Age': '86400'
};

export default {
  async fetch(request) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS });
    }

    const target = new URL(request.url).searchParams.get('url');
    if (!target) {
      return text('Add ?url= followed by an encoded YouTube address.', 400);
    }

    let parsed;
    try {
      parsed = new URL(target);
    } catch {
      return text('That is not a valid address.', 400);
    }

    if (parsed.protocol !== 'https:' || !ALLOWED.test(parsed.hostname)) {
      return text('This relay only forwards to youtube.com.', 403);
    }

    let upstream;
    try {
      upstream = await fetch(parsed.toString(), {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
          'Cookie': 'CONSENT=YES+cb; PREF=hl=en&gl=US',
          'Sec-Fetch-Mode': 'navigate'
        },
        redirect: 'follow'
      });
    } catch (err) {
      return text('Could not reach YouTube: ' + err.message, 502);
    }

    const body = await upstream.text();

    return new Response(body, {
      status: upstream.status,
      headers: {
        ...CORS,
        'Content-Type': (upstream.headers.get('content-type') || 'text/plain') + '',
        'Cache-Control': 'public, max-age=1800'
      }
    });
  }
};

function text(message, status) {
  return new Response(message, {
    status,
    headers: { ...CORS, 'Content-Type': 'text/plain; charset=utf-8' }
  });
}
