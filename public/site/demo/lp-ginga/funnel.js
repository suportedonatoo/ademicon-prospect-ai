// Funil de entrada da Ginga: boas-vindas (18+) → conta → dados → endereço → depósito.
// Usado pelo lobby e pela mesa: import { enter, requireAccount, openFunnel } from '/funnel.js'.
// Os validadores são exportados para teste (test/funnel.test.ts roda no Node).
//
// Dados: nesta fase não há backend de contas. Os dados pessoais ficam só na memória
// da página; no navegador guardamos apenas o apelido e a marca "cadastro feito".
// BACKEND (fase 5): cada etapa vira POST /api/cadastro/<etapa>, com a validação
// repetida no servidor; o CPF ainda passa por consulta de KYC antes do 1º saque.

// ---------- Validação (pura, sem DOM) ----------
export const digits = (v) => String(v ?? '').replace(/\D/g, '');

export function validCPF(v) {
  const d = digits(v);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  for (const n of [9, 10]) {
    let sum = 0;
    for (let i = 0; i < n; i++) sum += Number(d[i]) * (n + 1 - i);
    if (((sum * 10) % 11) % 10 !== Number(d[n])) return false;
  }
  return true;
}

// Idade completa em anos numa data de referência (padrão: hoje).
export function ageOn(birth, today = new Date()) {
  const b = new Date(`${birth}T12:00:00`);
  if (Number.isNaN(b.getTime())) return -1;
  let age = today.getFullYear() - b.getFullYear();
  const m = today.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < b.getDate())) age--;
  return age;
}

export const MIN_DEPOSIT = 10;
export const MAX_DEPOSIT = 5000;

// Cada regra devolve a mensagem de erro, ou '' quando está tudo certo.
export const RULES = {
  nickname: (v) => /^(?!__)[A-Za-z0-9_.]{3,20}$/.test(v) ? '' : 'Use de 3 a 20 letras, números, ponto ou _.',
  email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : 'Informe um e-mail válido.',
  password: (v) => v.length >= 8 && /[A-Za-z]/.test(v) && /\d/.test(v) ? '' : 'Mínimo de 8 caracteres, com letras e números.',
  fullName: (v) => v.trim().split(/\s+/).length >= 2 && v.trim().length >= 5 ? '' : 'Escreva seu nome completo, como no documento.',
  cpf: (v) => validCPF(v) ? '' : 'CPF inválido. Confira os números.',
  birth: (v) => { const a = ageOn(v); return a < 0 || a > 120 ? 'Informe sua data de nascimento.' : a < 18 ? 'A Ginga é só para maiores de 18 anos.' : ''; },
  phone: (v) => /^[1-9]{2}9\d{8}$/.test(digits(v)) ? '' : 'Informe um celular com DDD.',
  cep: (v) => digits(v).length === 8 ? '' : 'CEP com 8 números.',
  street: (v) => v.trim().length >= 3 ? '' : 'Informe a rua.',
  number: (v) => v.trim() ? '' : 'Informe o número (ou "s/n").',
  district: (v) => v.trim().length >= 2 ? '' : 'Informe o bairro.',
  city: (v) => v.trim().length >= 2 ? '' : 'Informe a cidade.',
  uf: (v) => UFS.includes(v) ? '' : 'Escolha o estado.',
  amount: (v) => { const n = Number(v); return Number.isInteger(n) && n >= MIN_DEPOSIT && n <= MAX_DEPOSIT ? '' : `Escolha um valor inteiro entre R$ ${MIN_DEPOSIT} e R$ ${MAX_DEPOSIT.toLocaleString('pt-BR')}.`; },
};
export const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');

export const mask = {
  cpf: (v) => digits(v).slice(0, 11).replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2'),
  phone: (v) => digits(v).slice(0, 11).replace(/^(\d{2})(\d)/, '($1) $2').replace(/(\d{5})(\d{1,4})$/, '$1-$2'),
  cep: (v) => digits(v).slice(0, 8).replace(/(\d{5})(\d)/, '$1-$2'),
};

// ---------- Interface ----------
const KEY = 'ginga-account';
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch {} },
};
export const needsOnboarding = () => store.get(KEY) !== 'ok';
const session = {
  get: (k) => { try { return sessionStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { sessionStorage.setItem(k, v); } catch {} },
};

// Visitante: quem fechou o funil no X só para conhecer a casa. Navega e assiste com um
// apelido provisório; para sentar, depositar, se inscrever ou conversar, o funil volta.
// ponytail: o bloqueio do visitante é só na tela; com contas reais o servidor recusa (fase 5).
export function guestName() {
  let g = store.get('ginga-guest');
  if (!g) { g = `Visitante${Math.floor(1000 + Math.random() * 9000)}`; store.set('ginga-guest', g); }
  return g;
}
export const isGuest = () => needsOnboarding();

// Apelido com que a página entra. Abre o funil uma vez por sessão para quem não tem conta.
export async function enter(hint) {
  // Vindo da landing com cadastro feito (?conta=ok&name=...): não pergunta de novo.
  // ponytail: passagem só pela URL porque não há backend; com contas reais vira sessão/cookie.
  const q = new URLSearchParams(location.search);
  if (q.get('conta') === 'ok' && RULES.nickname(q.get('name') || '') === '') {
    store.set(KEY, 'ok');
    store.set('ginga-name', q.get('name'));
  }
  if (needsOnboarding() && session.get('ginga-browse') !== '1') {
    const r = await openFunnel({ nickname: hint });
    if (r) return r.nickname;
  }
  return needsOnboarding() ? guestName() : hint || store.get('ginga-name');
}

// Para ações que exigem conta. Já tem: true. Visitante: abre o funil; se terminar, recarrega
// a página com o apelido novo (a conexão é por apelido) e devolve false.
export async function requireAccount() {
  if (!needsOnboarding()) return true;
  const r = await openFunnel();
  if (r) {
    const u = new URL(location.href);
    u.searchParams.delete('name');
    location.replace(u);
  }
  return false;
}

const STEPS = ['Conta', 'Dados', 'Endereço', 'Depósito'];
const LOGO = '<svg viewBox="0 0 100 100" width="44" height="44" aria-hidden="true"><path d="M72.78 20.84 A37 37 0 1 0 87 50" fill="none" stroke="#F4EFE3" stroke-width="14"/><circle cx="63" cy="50" r="11" fill="#C9A24B"/><circle cx="59.6" cy="46.4" r="3" fill="#F4EFE3" fill-opacity="0.85"/></svg>';
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const CSS = `
.gf { padding: 0; border: 0; background: transparent; color: #F4EFE3; font-family: Archivo, system-ui, sans-serif;
  width: min(100vw - 32px, 480px); max-height: calc(100dvh - 32px); overflow: visible; }
.gf::backdrop { background: rgba(3,10,7,0.72); backdrop-filter: blur(6px); }
.gf-box { position: relative; background: linear-gradient(180deg, #0D3125 0%, #08201A 100%); border: 1px solid rgba(201,162,75,0.45);
  border-radius: 24px; padding: 26px 24px 22px; box-shadow: 0 30px 80px rgba(0,0,0,0.6); max-height: calc(100dvh - 32px); overflow-y: auto; }
.gf h2 { margin: 0 0 6px; font-size: 24px; font-weight: 700; letter-spacing: -0.02em; }
.gf p.lead { margin: 0 0 18px; color: rgba(244,239,227,0.68); font-size: 15px; line-height: 1.45; }
.gf-top { display: flex; align-items: center; gap: 10px; margin-bottom: 16px; min-height: 40px; padding-right: 50px; }
.gf-x { position: absolute; top: 18px; right: 18px; width: 40px; height: 40px; border-radius: 50%; border: 1px solid rgba(244,239,227,0.16); background: transparent; color: #F4EFE3; font-size: 16px; cursor: pointer; display: grid; place-items: center; z-index: 2; }
.gf-x:hover, .gf-back:hover { border-color: rgba(201,162,75,0.6); }
.gf-back { width: 40px; height: 40px; border-radius: 50%; border: 1px solid rgba(244,239,227,0.16); background: transparent; color: #F4EFE3; font-size: 18px; cursor: pointer; flex: none; }
.gf-prog { flex: 1; }
.gf-prog ol { list-style: none; display: flex; gap: 6px; margin: 0 0 6px; padding: 0; }
.gf-prog li { flex: 1; height: 5px; border-radius: 3px; background: rgba(244,239,227,0.12); }
.gf-prog li.done { background: #1FB277; } .gf-prog li.on { background: #FFC21A; }
.gf-prog small { font-size: 12px; color: rgba(244,239,227,0.6); font-weight: 600; letter-spacing: 0.02em; }
.gf-prog small b { color: #FFC21A; }
.gf-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.gf-grid .full { grid-column: 1 / -1; }
.gf label.f { display: flex; flex-direction: column; gap: 6px; font-size: 13px; font-weight: 600; color: rgba(244,239,227,0.8); }
.gf input, .gf select { width: 100%; font: inherit; font-size: 16px; font-weight: 500; color: #F4EFE3; background: #06140F; border: 1px solid rgba(244,239,227,0.16);
  border-radius: 12px; padding: 12px 14px; outline: none; min-height: 48px; }
.gf input:focus, .gf select:focus { border-color: #C9A24B; box-shadow: 0 0 0 3px rgba(201,162,75,0.2); }
.gf input[aria-invalid=true], .gf select[aria-invalid=true] { border-color: #E0533D; }
.gf .err { color: #FF8A73; font-size: 12px; font-weight: 500; min-height: 0; }
.gf .err:empty { display: none; }
.gf .pw { position: relative; } .gf .pw input { padding-right: 70px; }
.gf .pw button { position: absolute; right: 6px; top: 50%; transform: translateY(-50%); background: none; border: 0; color: #C9A24B; font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; padding: 8px; }
.gf .check { display: flex; gap: 10px; align-items: flex-start; font-size: 14px; color: rgba(244,239,227,0.85); line-height: 1.4; padding: 12px 14px; border-radius: 14px; background: rgba(6,20,15,0.6); border: 1px solid rgba(244,239,227,0.1); cursor: pointer; }
.gf .check input { width: 20px; height: 20px; min-height: 0; flex: none; margin: 1px 0 0; accent-color: #FFC21A; }
.gf .check a { color: #FFC21A; }
.gf .checks { display: flex; flex-direction: column; gap: 10px; margin-bottom: 4px; }
.gf-actions { display: flex; gap: 10px; margin-top: 20px; }
.gf-btn { flex: 1; min-height: 54px; border-radius: 16px; border: 0; font: inherit; font-size: 17px; font-weight: 800; cursor: pointer; }
.gf-btn.primary { background: #FFC21A; color: #141414; box-shadow: 0 8px 24px rgba(255,194,26,0.25); }
.gf-btn.ghost { background: transparent; color: #F4EFE3; border: 1px solid rgba(244,239,227,0.2); font-weight: 700; }
.gf-link { display: block; margin: 14px auto 0; background: none; border: 0; color: rgba(244,239,227,0.6); font: inherit; font-size: 14px; text-decoration: underline; cursor: pointer; }
.gf-hero { text-align: center; padding: 6px 0 4px; } .gf-hero > svg { display: block; margin: 0 auto; }
.gf-hero .badge { display: inline-flex; align-items: center; gap: 8px; margin: 14px 0 12px; padding: 6px 12px; border-radius: 999px; border: 1px solid rgba(201,162,75,0.5); color: #C9A24B; font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
.gf-hero .badge b { display: grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; border: 1.5px solid #C9A24B; font-size: 10px; letter-spacing: 0; }
.gf-perks { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 0 0 18px; }
.gf-perks div { background: rgba(6,20,15,0.6); border: 1px solid rgba(244,239,227,0.1); border-radius: 14px; padding: 12px 8px; text-align: center; font-size: 12px; color: rgba(244,239,227,0.7); }
.gf-perks b { display: block; font-size: 17px; color: #FFC21A; margin-bottom: 2px; }
.gf-amounts { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
.gf-amounts button { min-height: 52px; border-radius: 14px; border: 1px solid rgba(244,239,227,0.16); background: #06140F; color: #F4EFE3; font: inherit; font-size: 16px; font-weight: 700; cursor: pointer; }
.gf-amounts button[aria-pressed=true] { border-color: #FFC21A; background: rgba(255,194,26,0.12); color: #FFC21A; }
.gf-money { position: relative; } .gf-money span { position: absolute; left: 14px; top: 50%; transform: translateY(-50%); color: rgba(244,239,227,0.6); font-weight: 700; }
.gf-money input { padding-left: 44px; font-size: 20px; font-weight: 700; }
.gf-method { display: flex; align-items: center; gap: 12px; padding: 14px; border-radius: 14px; border: 1px solid #1FB277; background: rgba(31,178,119,0.08); }
.gf-method i { width: 36px; height: 36px; border-radius: 10px; background: #1FB277; color: #06140F; display: grid; place-items: center; font-style: normal; font-weight: 800; font-size: 13px; }
.gf-method div { flex: 1; font-size: 14px; } .gf-method small { display: block; color: rgba(244,239,227,0.6); font-size: 12px; margin-top: 2px; }
.gf-sum { display: flex; justify-content: space-between; font-size: 14px; color: rgba(244,239,227,0.7); padding: 12px 2px 0; }
.gf-sum b { color: #F4EFE3; }
.gf-qr { width: 180px; height: 180px; margin: 4px auto 14px; border-radius: 14px; background: #FBF8F1; padding: 12px; display: grid; grid-template-columns: repeat(21, 1fr); }
.gf-qr i { display: block; } .gf-qr i.k { background: #141414; }
.gf-code { display: flex; gap: 8px; } .gf-code input { font-size: 13px; font-family: ui-monospace, monospace; }
.gf-code button { flex: none; padding: 0 16px; border-radius: 12px; border: 0; background: #F4EFE3; color: #141414; font: inherit; font-weight: 800; cursor: pointer; }
.gf-note { margin-top: 14px; font-size: 12px; color: rgba(244,239,227,0.55); text-align: center; line-height: 1.4; }
.gf-sim { display: inline-block; margin-bottom: 8px; padding: 3px 8px; border-radius: 6px; background: rgba(224,83,61,0.16); color: #FF8A73; font-size: 11px; font-weight: 700; letter-spacing: 0.06em; }
@media (max-width: 520px) {
  .gf { width: 100vw; max-width: 100vw; max-height: 100dvh; margin: auto 0 0; }
  .gf-box { border-radius: 24px 24px 0 0; max-height: 92dvh; padding: 20px 16px calc(18px + env(safe-area-inset-bottom)); border-bottom: 0; }
  .gf-grid { grid-template-columns: 1fr; }
  .gf-amounts { grid-template-columns: repeat(2, 1fr); }
}`;

const field = (name, label, attrs = '', cls = 'full') => `
  <label class="f ${cls}">${label}<input name="${name}" ${attrs}><span class="err" id="e-${name}"></span></label>`;

// Cada etapa: render(dados) → HTML do formulário; fields = campos validados ao continuar.
const VIEWS = {
  boasvindas: {
    render: () => `
      <div class="gf-hero">${LOGO}
        <div class="badge"><b>18+</b>Jogo responsável</div>
        <h2>Bem-vindo à Ginga</h2>
        <p class="lead">Poker e jogos de habilidade, mesa a mesa. Crie sua conta em 2 minutos e sente na próxima mão.</p>
      </div>
      <div class="gf-perks"><div><b>2 min</b>para criar a conta</div><div><b>Pix</b>depósito na hora</div><div><b>24h</b>mesas abertas</div></div>
      <div class="checks">
        <label class="check"><input type="checkbox" name="adult"><span>Confirmo que tenho <b>18 anos ou mais</b>.</span></label>
        <label class="check"><input type="checkbox" name="terms"><span>Li e aceito os <a href="#" onclick="return false">Termos de Uso</a> e a <a href="#" onclick="return false">Política de Privacidade</a>.</span></label>
        <span class="err" id="e-adult"></span>
      </div>`,
    validate: (f) => !f.adult.checked ? { adult: 'Confirme que você tem 18 anos ou mais para continuar.' }
      : !f.terms.checked ? { adult: 'Aceite os Termos e a Política de Privacidade para continuar.' } : {},
    cta: 'Criar minha conta',
  },
  conta: {
    title: 'Crie sua conta', lead: 'É assim que você vai aparecer nas mesas.',
    render: (d) => `<div class="gf-grid">
      ${field('nickname', 'Apelido na mesa', `value="${esc(d.nickname)}" maxlength="20" autocomplete="username" placeholder="ex.: joao.v" autocapitalize="off" spellcheck="false"`)}
      ${field('email', 'E-mail', `type="email" value="${esc(d.email)}" autocomplete="email" placeholder="voce@email.com" inputmode="email"`)}
      <label class="f full">Senha<span class="pw"><input name="password" type="password" value="${esc(d.password)}" autocomplete="new-password" placeholder="8+ caracteres, letras e números"><button type="button" data-pw>Mostrar</button></span><span class="err" id="e-password"></span></label>
    </div>`,
    fields: ['nickname', 'email', 'password'],
  },
  dados: {
    title: 'Seus dados', lead: 'Precisamos deles para liberar saques no seu nome. Ficam protegidos com a gente.',
    render: (d) => `<div class="gf-grid">
      ${field('fullName', 'Nome completo', `value="${esc(d.fullName)}" autocomplete="name" placeholder="Como no documento"`)}
      ${field('cpf', 'CPF', `value="${esc(d.cpf)}" inputmode="numeric" placeholder="000.000.000-00" data-mask="cpf"`, '')}
      ${field('birth', 'Nascimento', `type="date" value="${esc(d.birth)}" autocomplete="bday" max="${new Date().toISOString().slice(0, 10)}"`, '')}
      ${field('phone', 'Celular', `type="tel" value="${esc(d.phone)}" autocomplete="tel-national" inputmode="numeric" placeholder="(11) 90000-0000" data-mask="phone"`)}
    </div>`,
    fields: ['fullName', 'cpf', 'birth', 'phone'],
  },
  endereco: {
    title: 'Endereço', lead: 'Onde você mora. Usamos para confirmar sua identidade.',
    // Busca de CEP (ex.: ViaCEP) entraria no evento input do campo cep.
    render: (d) => `<div class="gf-grid">
      ${field('cep', 'CEP', `value="${esc(d.cep)}" inputmode="numeric" autocomplete="postal-code" placeholder="00000-000" data-mask="cep"`, '')}
      <label class="f">Estado<select name="uf" autocomplete="address-level1"><option value="">Escolha</option>${UFS.map((u) => `<option ${d.uf === u ? 'selected' : ''}>${u}</option>`).join('')}</select><span class="err" id="e-uf"></span></label>
      ${field('street', 'Rua', `value="${esc(d.street)}" autocomplete="address-line1" placeholder="Rua, avenida…"`)}
      ${field('number', 'Número', `value="${esc(d.number)}" placeholder="123"`, '')}
      <label class="f">Complemento<input name="complement" value="${esc(d.complement)}" autocomplete="address-line2" placeholder="Opcional"></label>
      ${field('district', 'Bairro', `value="${esc(d.district)}" placeholder="Bairro"`, '')}
      ${field('city', 'Cidade', `value="${esc(d.city)}" autocomplete="address-level2" placeholder="Cidade"`, '')}
    </div>`,
    fields: ['cep', 'uf', 'street', 'number', 'district', 'city'],
  },
  deposito: {
    title: 'Primeiro depósito', lead: 'Escolha quanto quer colocar na sua carteira Ginga.',
    render: (d) => `
      <div class="gf-amounts">${[20, 50, 100, 200].map((v) => `<button type="button" data-amount="${v}" aria-pressed="${Number(d.amount) === v}">R$ ${v}</button>`).join('')}</div>
      <label class="f full" style="margin-top:12px">Outro valor<span class="gf-money"><span>R$</span><input name="amount" inputmode="numeric" value="${esc(d.amount)}" placeholder="${MIN_DEPOSIT} a ${MAX_DEPOSIT}"></span><span class="err" id="e-amount"></span></label>
      <div style="margin-top:14px" class="gf-method"><i>PIX</i><div><b>Pix</b><small>Cai na hora · sem taxa</small></div><span aria-hidden="true">✓</span></div>
      <div class="gf-sum"><span>Total a pagar</span><b data-sum>${Number(d.amount) ? `R$ ${Number(d.amount).toLocaleString('pt-BR')}` : '—'}</b></div>`,
    fields: ['amount'],
    cta: 'Gerar Pix',
  },
  pix: {
    title: 'Pague com Pix', lead: 'Abra o app do seu banco e escaneie o código, ou use o Pix copia e cola.',
    render: (d) => `
      <div style="text-align:center"><span class="gf-sim">DEMONSTRAÇÃO · NENHUMA COBRANÇA REAL</span></div>
      <div class="gf-qr" aria-label="QR Code de demonstração">${fakeQr(d.pixCode)}</div>
      <div class="gf-code"><input readonly value="${esc(d.pixCode)}" aria-label="Pix copia e cola"><button type="button" data-copy>Copiar</button></div>
      <div class="gf-sum"><span>Valor</span><b>R$ ${Number(d.amount).toLocaleString('pt-BR')}</b></div>
      <p class="gf-note">O saldo entra assim que o banco confirmar o pagamento. Você pode ir para a mesa enquanto isso.</p>`,
    cta: 'Ir para a mesa',
  },
};
const ORDER = ['boasvindas', 'conta', 'dados', 'endereco', 'deposito', 'pix'];

// QR só de enfeite: padrão determinístico a partir do código, com os três "olhos".
function fakeQr(code) {
  let h = 0;
  const cells = [];
  for (let i = 0; i < 21 * 21; i++) {
    const x = i % 21, y = Math.floor(i / 21);
    const eye = (ex, ey) => x >= ex && x < ex + 7 && y >= ey && y < ey + 7;
    let on;
    if (eye(0, 0) || eye(14, 0) || eye(0, 14)) {
      const ex = x < 7 ? 0 : 14, ey = y < 7 ? 0 : 14, dx = x - ex, dy = y - ey;
      on = dx === 0 || dx === 6 || dy === 0 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4);
    } else {
      h = (h * 31 + code.charCodeAt(i % code.length) + i) >>> 0;
      on = (h >> 7) % 2 === 1;
    }
    cells.push(`<i class="${on ? 'k' : ''}"></i>`);
  }
  return cells.join('');
}

// Abre o funil. Resolve com { nickname } quando a pessoa termina (ou pula o depósito).
// opts.step: começar numa etapa (ex.: 'deposito' pelo botão Depositar). opts.nickname: sugestão.
export function openFunnel(opts = {}) {
  if (!document.getElementById('gf-css')) {
    const st = document.createElement('style');
    st.id = 'gf-css';
    st.textContent = CSS;
    document.head.append(st);
  }
  const data = { nickname: opts.nickname || '', amount: 50 };
  const only = opts.step === 'deposito'; // só o depósito, conta já existe
  let at = ORDER.indexOf(opts.step || 'boasvindas');
  const dlg = document.createElement('dialog');
  dlg.className = 'gf';
  dlg.setAttribute('aria-labelledby', 'gf-title');
  document.body.append(dlg);

  return new Promise((resolve) => {
    const finish = () => {
      store.set(KEY, 'ok');
      store.set('ginga-name', data.nickname || opts.nickname || '');
      dlg.close();
      dlg.remove();
      resolve({ nickname: data.nickname || opts.nickname });
    };
    // X ou Esc: antes da conta pronta, a pessoa vira visitante (só conhece a casa);
    // no depósito do cadastro, a conta já existe e só o depósito fica para depois.
    const close = () => {
      if (!only && ['deposito', 'pix'].includes(ORDER[at])) return finish();
      if (!only) session.set('ginga-browse', '1');
      dlg.close();
      dlg.remove();
      resolve(null);
    };
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });

    const draw = () => {
      const key = ORDER[at];
      const v = VIEWS[key];
      const stepNo = Math.min(at, 4); // 1..4 nas etapas com progresso
      const canBack = at > 0 && !(only && key === 'deposito');
      dlg.innerHTML = `<form class="gf-box" novalidate>
        <button type="button" class="gf-x" data-x aria-label="${only ? 'Fechar' : 'Fechar e só conhecer a casa'}" title="${only ? 'Fechar' : 'Só conhecer a casa'}">✕</button>
        ${key === 'boasvindas' ? '' : `<div class="gf-top">
          ${canBack ? '<button type="button" class="gf-back" data-back aria-label="Voltar">←</button>' : ''}
          ${only ? '' : `<div class="gf-prog" aria-label="Etapa ${stepNo} de 4"><ol>${STEPS.map((_, i) =>
            `<li class="${i + 1 < stepNo || key === 'pix' ? 'done' : i + 1 === stepNo ? 'on' : ''}"></li>`).join('')}</ol>
            <small>Etapa <b>${stepNo}</b> de 4 · ${STEPS[stepNo - 1]}</small></div>`}
        </div>
        <h2 id="gf-title">${only && key === 'deposito' ? 'Depositar' : v.title}</h2><p class="lead">${v.lead}</p>`}
        ${v.render(data)}
        <div class="gf-actions"><button class="gf-btn primary" type="submit">${v.cta || 'Continuar'}</button></div>
        ${key === 'deposito' ? `<button type="button" class="gf-link" data-skip>${only ? 'Cancelar' : 'Depositar depois'}</button>` : ''}
      </form>`;
      const form = dlg.querySelector('form');
      const f = form.elements;

      form.querySelectorAll('[data-mask]').forEach((el) => el.addEventListener('input', () => { el.value = mask[el.dataset.mask](el.value); }));
      form.querySelector('[data-back]')?.addEventListener('click', () => { save(); at--; draw(); });
      form.querySelector('[data-pw]')?.addEventListener('click', (e) => {
        const show = f.password.type === 'password';
        f.password.type = show ? 'text' : 'password';
        e.target.textContent = show ? 'Ocultar' : 'Mostrar';
      });
      form.querySelector('[data-x]').addEventListener('click', close);
      form.querySelector('[data-skip]')?.addEventListener('click', close);
      const sum = form.querySelector('[data-sum]');
      const syncAmount = () => {
        const n = Number(digits(f.amount.value));
        f.amount.value = n || '';
        form.querySelectorAll('[data-amount]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.amount) === n)));
        if (sum) sum.textContent = n ? `R$ ${n.toLocaleString('pt-BR')}` : '—';
      };
      f.amount?.addEventListener('input', syncAmount);
      form.querySelectorAll('[data-amount]').forEach((b) => b.addEventListener('click', () => { f.amount.value = b.dataset.amount; syncAmount(); }));
      form.querySelector('[data-copy]')?.addEventListener('click', async (e) => {
        try { await navigator.clipboard.writeText(data.pixCode); e.target.textContent = 'Copiado'; } catch { f[0].select(); }
      });
      // Erro some assim que a pessoa corrige o campo.
      for (const name of v.fields || []) f[name].addEventListener('input', () => {
        if (f[name].getAttribute('aria-invalid') === 'true' && !RULES[name](f[name].value)) setErr(name, '');
      });

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const errs = v.validate ? v.validate(f) : Object.fromEntries((v.fields || []).map((n) => [n, RULES[n](f[n].value)]).filter(([, m]) => m));
        for (const n of v.fields || []) setErr(n, errs[n] || '');
        if (key === 'boasvindas') setErr('adult', errs.adult || '');
        const first = Object.keys(errs)[0];
        if (first) return f[first]?.focus();
        save();
        if (key === 'deposito') {
          // PROVEDOR DE PAGAMENTO — aqui o backend cria a cobrança Pix num PSP (ex.: Efí, Mercado Pago,
          // Stark Bank) com { valor: data.amount, cpf do pagador } e devolve o QR e o copia-e-cola.
          // O saldo só sobe quando o webhook do PSP confirmar o pagamento, nunca por este clique.
          // Cartão não entra aqui: se um dia entrar, só por campos hospedados do PSP (o número nunca toca nosso servidor).
          data.pixCode = `00020126SIMULADO.GINGA.${data.amount}.${Date.now().toString(36).toUpperCase()}5204000053039865802BR`;
        }
        if (key === 'pix') return finish();
        at++;
        draw();
      });
      const setErr = (n, msg) => {
        const el = dlg.querySelector(`#e-${n}`);
        if (el) el.textContent = msg;
        f[n]?.setAttribute?.('aria-invalid', msg ? 'true' : 'false');
      };
      const save = () => {
        for (const el of form.elements) if (el.name && el.type !== 'checkbox') data[el.name] = el.value;
      };
      (form.querySelector('input:not([type=checkbox]):not([readonly]), select') || form.querySelector('button[type=submit]')).focus({ preventScroll: true });
    };
    draw();
    dlg.showModal();
  });
}
