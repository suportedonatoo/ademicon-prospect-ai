/**
 * SISTEMA FORA DO AR (pedido em 05/12/2026).
 * true  → todas as telas e a API do Prospect AI respondem "fora do ar" e as rotinas automáticas
 *         (follow-ups, IA no WhatsApp, fila de envio) não rodam. O site da Stack (public/site) continua no ar.
 * Para religar: troque para false, faça push e aguarde a Hostinger publicar. Os dados ficam no banco.
 */
export const SYSTEM_OFFLINE = true;

export const OFFLINE_HTML = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Sistema fora do ar</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#eef2ec;color:#131c17;font:16px/1.5 system-ui,-apple-system,Segoe UI,sans-serif;padding:16px}main{max-width:420px;text-align:center}h1{font-size:22px;margin:0 0 8px}p{margin:0;color:#4b5650}</style></head><body><main><h1>Sistema fora do ar</h1><p>Este serviço está temporariamente indisponível.</p></main></body></html>`;
