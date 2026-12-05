import { NextResponse, type NextRequest } from 'next/server';
import { allowQueryFallback, CENTRAL_SITE, isValidSubdomain, subdomainFromHost } from './lib/site';

// Cada PJ tem seu endereço: <subdominio>.<LANDING_BASE_DOMAIN>. A página "/" é reescrita para /s/<subdominio>.
// O endereço principal (sem subdomínio) é a LANDING CENTRAL → /s/central. A lista de unidades fica em /unidades.
// LANDING FORA DO AR (pedido em 05/12/2026): toda página e API responde "fora do ar".
// Para religar: troque para false e faça push (a Netlify publica sozinha).
const LANDING_OFFLINE = true;
const OFFLINE_HTML = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Página fora do ar</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f6f6f4;color:#18181b;font:16px/1.5 system-ui,-apple-system,Segoe UI,sans-serif;padding:16px}main{max-width:420px;text-align:center}h1{font-size:22px;margin:0 0 8px}p{margin:0;color:#52525b}</style></head><body><main><h1>Página fora do ar</h1><p>Esta página está temporariamente indisponível.</p></main></body></html>`;

export function middleware(req: NextRequest) {
  const { pathname, searchParams } = req.nextUrl;
  if (LANDING_OFFLINE) {
    if (pathname.startsWith('/api/')) return NextResponse.json({ error: 'Página fora do ar.' }, { status: 503 });
    return new NextResponse(OFFLINE_HTML, { status: 503, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
  }
  // /s/* é interno: não pode ser acessado direto (evita abrir a landing de outra PJ pelo endereço errado).
  if (pathname.startsWith('/s/')) return new NextResponse('Not found', { status: 404 });
  // Link do consultor/unidade por CAMINHO: <site>/c/<link> (usado quando não há subdomínio, ex.: netlify.app).
  const byPath = pathname.match(/^\/c\/([a-z0-9-]+)\/?$/);
  if (byPath) {
    if (!isValidSubdomain(byPath[1])) return new NextResponse('Not found', { status: 404 });
    const url = req.nextUrl.clone();
    url.pathname = `/s/${byPath[1]}`;
    return NextResponse.rewrite(url);
  }
  if (pathname !== '/') return NextResponse.next();
  const fromHost = subdomainFromHost(req.headers.get('x-forwarded-host') ?? req.headers.get('host'));
  const fromQuery = allowQueryFallback() ? searchParams.get('pj') : null;
  const site = fromHost ?? (isValidSubdomain(fromQuery) ? fromQuery : CENTRAL_SITE);
  const url = req.nextUrl.clone();
  url.pathname = `/s/${site}`;
  return NextResponse.rewrite(url);
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] };
