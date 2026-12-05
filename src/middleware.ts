import { withBase } from '@/lib/base-path';
import { NextResponse, type NextRequest } from 'next/server';
import { OFFLINE_HTML, SYSTEM_OFFLINE } from '@/lib/offline';

export function middleware(req: NextRequest) {
  // Sistema fora do ar: só o site da Stack (/site/*, servido pelo mesmo app) continua respondendo.
  if (SYSTEM_OFFLINE) {
    const path = req.nextUrl.pathname.replace(/^\/secret-ademicon(?=\/|$)/, '');
    if (!path.startsWith('/site/') && path !== '/site') {
      if (path.startsWith('/api/')) return NextResponse.json({ error: { code: 'OFFLINE', message: 'Sistema fora do ar.' } }, { status: 503 });
      return new NextResponse(OFFLINE_HTML, { status: 503, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
    }
    return NextResponse.next();
  }
  if (!req.nextUrl.pathname.replace(/^\/secret-ademicon/, '').startsWith('/landing/')) return NextResponse.next();
  // Identificador anônimo de visitante das landings (sem dado pessoal): mantém a MESMA variante de
  // experimento A/B entre visitas. Só em /landing/*.
  const existing = req.cookies.get('pa_vid')?.value;
  if (existing && /^[a-f0-9-]{36}$/.test(existing)) return NextResponse.next();
  const vid = crypto.randomUUID();
  const headers = new Headers(req.headers);
  headers.set('x-pa-vid', vid);
  const res = NextResponse.next({ request: { headers } });
  res.cookies.set('pa_vid', vid, { httpOnly: true, sameSite: 'lax', path: withBase('/landing'), maxAge: 60 * 60 * 24 * 90, secure: process.env.NODE_ENV === 'production' });
  return res;
}

// Todas as rotas, menos os arquivos internos do Next (para o site e a página de aviso carregarem).
export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] };
