/* ELIMU Finance PWA — app-v2 (version corrigée) */
const $ = s => document.querySelector(s), app = $('#app'), KEY = 'elimu.finance.v2';
const cfg = window.ELIMU_FINANCE_CONFIG || {};

/* ---------- État persistant (tolérant aux données corrompues / quota plein) ---------- */
function loadSaved() {
  try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' ? v : {}; }
  catch { return {}; }
}
const state = Object.assign({ school: null, students: [], fees: [], queue: [], pair: null, manual: null, sequence: 0, lastSync: '', error: '', view: 'dashboard' }, loadSaved());
if (!Array.isArray(state.students)) state.students = [];
if (!Array.isArray(state.fees)) state.fees = [];
if (!Array.isArray(state.queue)) state.queue = [];
if (!Number.isFinite(state.sequence)) state.sequence = 0;

let quotaWarned = false;
const save = () => {
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch { if (!quotaWarned) { quotaWarned = true; toast('Stockage du téléphone plein : les données ne sont plus sauvegardées.'); } }
};

/* ---------- Utilitaires ---------- */
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[c]));
const money = v => `${Number(v || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${state.school?.currency || 'USD'}`;
let toastTimer;
function toast(m) {
  const e = $('#toast'); if (!e) return;
  e.textContent = m; e.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => e.classList.remove('show'), 3500);
}
const updateNetworkBadge = () => { const e = $('#networkBadge'); if (e) e.textContent = navigator.onLine ? 'En ligne · Supabase' : 'Hors connexion'; };
window.addEventListener('online', updateNetworkBadge);
window.addEventListener('offline', updateNetworkBadge);
const uid = () => `PWA-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
function parseAmount(v) {
  const n = Number(String(v ?? '').replace(/[\s\u00a0\u202f]/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
}

/* Priorité : QR (pair) > saisie manuelle > shared-config. */
const config = () => ({
  url: state.pair?.supabaseUrl || state.manual?.url || cfg.supabaseUrl || '',
  key: state.pair?.supabaseKey || state.manual?.key || cfg.supabasePublishableKey || '',
  token: state.pair?.mobileToken || state.manual?.token || cfg.mobilePwaToken || ''
});
const paired = () => Boolean(state.pair?.pcBase && state.pair?.secret && state.pair?.deviceId);

function layout(title, sub, body) {
  app.innerHTML = `<section class="hero"><div><div class="eyebrow">${esc(state.school?.name || 'Établissement')}</div><h1>${title}</h1><p class="muted">${sub}</p></div><span class="badge source">${paired() ? 'PC lié' : 'PC non lié'}</span></section>${body}`;
}

/* ---------- Cryptographie / protocole PC (inchangé) ---------- */
async function digest(b) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join(''); }
async function hmac(secret, text) { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return [...new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(text)))].map(x => x.toString(16).padStart(2, '0')).join(''); }
function b64u(a) { let s = ''; a.forEach(x => s += String.fromCharCode(x)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
async function encryptCode(secret, text) { const e = new TextEncoder(), raw = e.encode(text), nonce = crypto.getRandomValues(new Uint8Array(16)), k = await crypto.subtle.importKey('raw', e.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); const d = async x => new Uint8Array(await crypto.subtle.sign('HMAC', k, e.encode(x))); const ke = await crypto.subtle.importKey('raw', await d('elimu-fin-enc'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), km = await crypto.subtle.importKey('raw', await d('elimu-fin-mac'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); let stream = new Uint8Array(0); for (let i = 0; stream.length < raw.length; i++) { const b = new Uint8Array(await crypto.subtle.sign('HMAC', ke, new Uint8Array([...nonce, 0, 0, 0, i]))), n = new Uint8Array(stream.length + b.length); n.set(stream); n.set(b, stream.length); stream = n } const cipher = raw.map((x, i) => x ^ stream[i]), mac = new Uint8Array(await crypto.subtle.sign('HMAC', km, new Uint8Array([...nonce, ...cipher]))); return b64u(new Uint8Array([...nonce, ...cipher, ...mac])); }

async function pcRequest(path, body, device = state.pair?.deviceId, secret = state.pair?.secret) {
  const base = state.pair?.pcBase || '';
  if (!base) throw Error('PC non lié : scannez le QR Finance dans Réglages.');
  if (location.protocol === 'https:' && base.startsWith('http:') && !/^http:\/\/(localhost|127\.0\.0\.1)/.test(base))
    throw Error('Le navigateur bloque l’accès au PC en HTTP depuis une page HTTPS. Ouvrez la PWA en HTTP depuis le PC (même Wi‑Fi) ou activez HTTPS sur le PC.');
  const data = new TextEncoder().encode(JSON.stringify(body ?? {})), stamp = String(Math.floor(Date.now() / 1000));
  const sig = await hmac(secret, `POST\n${path}\n\n${stamp}\n${await digest(data)}`);
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 15000);
  try {
    const r = await fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-ELIMU-FIN-DEVICE': device, 'X-ELIMU-FIN-TIMESTAMP': stamp, 'X-ELIMU-FIN-SIGNATURE': sig }, body: data, signal: controller.signal });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d.ok === false) throw Error(d.message || d.error || `PC ${r.status}`);
    return d;
  } catch (e) {
    if (e.name === 'AbortError') throw Error('Le PC ne répond pas (délai dépassé). Vérifiez le Wi‑Fi.');
    if (e && e.name === 'TypeError') throw Error('PC injoignable (Wi‑Fi, adresse ou blocage du navigateur).');
    throw e;
  } finally { clearTimeout(timer); }
}

/* Enregistre ce téléphone auprès du PC (obligatoire avant /auth/login et /sync/push). */
async function registerDevice() {
  if (!state.pair || state.pair.registered) return;
  await pcRequest('/pair', { deviceId: state.pair.deviceId, deviceLabel: 'PWA Finance', appVersion: '1.0.0' }, state.pair.pairingId, state.pair.secret);
  state.pair.registered = true; save();
}

/* ---------- Supabase ---------- */
let syncing = false;
async function supabase() {
  if (syncing) return;
  const c = config();
  if (!c.url || !c.key) throw Error('Configuration Supabase absente (Réglages).');
  syncing = true;
  const btn = $('#syncSupabase'); if (btn) btn.disabled = true;
  try {
    const base = c.url.replace(/\/$/, '');
    const call = body => {
      const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 15000);
      return fetch(base + '/functions/v1/portal-api', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: c.key }, body: JSON.stringify({ ...body, publishableKey: c.key, mobileToken: c.token }), signal: controller.signal })
        .then(async r => { const d = await r.json().catch(() => ({})); if (!r.ok || d.ok === false) throw Error(d.message || d.error || `Supabase ${r.status}`); return d; })
        .catch(e => { throw e.name === 'AbortError' ? Error('Supabase ne répond pas (délai dépassé).') : e; })
        .finally(() => clearTimeout(timer));
    };
    const finance = await call({ action: 'financeSnapshot', includeFlow: false });
    let mobile = null; try { mobile = await call({ action: 'mobileSnapshot' }); } catch { }
    const byMat = new Map((mobile?.students || []).map(x => [String(x.matricule), x]));
    state.school = finance.school || mobile?.school || state.school;
    let fees = Array.isArray(finance.fees) && finance.fees.length ? finance.fees : [];
    if (!fees.some(f => String(f.id) === 'SCOLARITE')) fees = [{ id: 'SCOLARITE', label: 'Frais scolaires' }, ...fees];
    state.fees = fees;
    state.students = (finance.students || []).map(x => {
      const m = byMat.get(String(x.matricule));
      return {
        id: x.id, matricule: x.matricule, name: x.name || m?.fullName || '', className: x.className || m?.className || '',
        // null = solde inconnu (snapshot mobile indisponible) : on ne bloque pas le paiement, le PC valide.
        due: m ? Number(m.totalDue || 0) : null, paid: m ? Number(m.totalPaid || 0) : null, balance: m ? Number(m.balance || 0) : null,
        feeBalances: Object.fromEntries((m?.feeBalances || []).map(f => [String(f.id), Number(f.balance || 0)]))
      };
    });
    state.lastSync = new Date().toISOString(); state.error = ''; save();
    const typing = document.activeElement && app.contains(document.activeElement) && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    if (!typing) render();
    toast('Références de paiement actualisées depuis Supabase.');
  } finally { syncing = false; if (btn) btn.disabled = false; }
}
const syncSupabaseSafe = () => supabase().catch(e => { state.error = e.message; save(); toast(`Supabase : ${e.message}`); });

/* ---------- Reçu provisoire ---------- */
function receiptMarkup(row) {
  const school = esc(state.school?.name || 'ELIMU'), student = esc(row.studentName || row.studentId || '—'),
    amount = Number(row.amount || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2 }), currency = esc(state.school?.currency || 'USD'),
    logo = new URL('assets/school-logo.png', location.href).href,
    when = new Date(row.createdAt || Date.now()).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
  return `<div class="provisional-receipt"><img class="provisional-receipt-logo" src="${esc(logo)}" alt="Logo de l'établissement"><h2>${school}</h2><div class="provisional-receipt-title">REÇU PROVISOIRE</div><div class="provisional-receipt-row"><b>Élève :</b> ${student}</div><div class="provisional-receipt-row"><b>Frais :</b> ${esc(row.label)}</div><div class="provisional-receipt-row"><b>Date :</b> ${esc(when)}</div><div class="provisional-receipt-row"><b>Référence :</b> ${esc(row.id)}</div><div class="provisional-receipt-amount">${amount} ${currency}</div><p>Le reçu officiel sera délivré par le logiciel ELIMU PC.</p></div>`;
}
function renderReceipt(row) {
  layout('Reçu provisoire', 'Le paiement est enregistré sur ce téléphone et sera transmis au PC par Wi‑Fi.', `<section class="card receipt-screen"><div class="actions no-print"><button class="button button-gold" id="printReceipt" type="button">Imprimer le reçu</button><button class="button button-outline" id="receiptBack" type="button">Nouveau paiement</button></div><div id="receiptPaper">${receiptMarkup(row)}</div><p class="helper no-print">Ce reçu est provisoire jusqu’à sa réception par le logiciel ELIMU PC.</p></section>`);
  $('#printReceipt').onclick = () => window.print();
  $('#receiptBack').onclick = () => { state.receipt = null; state.view = 'payment'; save(); render(); };
}

/* ---------- Envoi des opérations au PC ---------- */
let flushing = false;
const idOf = a => typeof a === 'string' ? a : (a?.operationId || a?.operation_id || a?.id || '');
/* Retourne : 'sent' | 'partial' | 'empty' | 'unpaired' | 'cancelled' | 'busy' ; lève une erreur si le PC refuse/injoignable. */
async function flush() {
  if (flushing) return 'busy';
  if (!state.queue.length) return 'empty';
  if (!paired()) return 'unpaired';
  const code = prompt('Code opérateur ELIMU Finance :');
  if (!code) return 'cancelled';
  flushing = true;
  try {
    await registerDevice();
    const login = await pcRequest('/auth/login', { codeEnc: await encryptCode(state.pair.secret, code) });
    const batch = state.queue.slice();
    const operations = batch.map((x, i) => {
      let payload;
      if (x.type === 'PAIEMENT') payload = { studentId: x.studentId, feeType: x.feeId === 'SCOLARITE' ? 'SCOLARITE' : 'FRAIS_CONNEXE', ancillaryFeeId: x.feeId === 'SCOLARITE' ? undefined : x.feeId, amountCents: Math.round(x.amount * 100), method: x.method, note: x.label };
      else if (x.type === 'SALAIRE') payload = { teacherId: x.party || x.label, period: x.category || '—', kind: 'SALAIRE', amountCents: Math.round(x.amount * 100), method: x.method };
      else payload = { label: x.label, amountCents: Math.round(x.amount * 100), category: x.category || undefined, method: x.method, [x.type === 'DEPENSE' ? 'beneficiary' : 'origin']: x.party || undefined };
      Object.keys(payload).forEach(k => { if (payload[k] === undefined || payload[k] === '') delete payload[k]; });
      return { operationId: x.id, sequence: state.sequence + i + 1, type: x.type, userId: login.user?.userId || '', executedAtDevice: x.createdAt, payload };
    });
    const r = await pcRequest('/sync/push', { deviceId: state.pair.deviceId, schoolId: state.school?.schoolId || state.school?.id || '', currency: state.school?.currency || 'USD', clientBatchId: `PWA-${Date.now()}`, operations });
    const accepted = Array.isArray(r.accepted) ? r.accepted : [];
    if (!accepted.length) throw Error(r.message || 'Le PC a refusé les opérations.');
    const ids = new Set(accepted.map(idOf).filter(Boolean));
    // Ne retire de la file que ce que le PC a réellement accepté (avant : tout était supprimé).
    const doneIds = ids.size ? ids : new Set(batch.slice(0, accepted.length).map(x => x.id));
    state.queue = state.queue.filter(x => !doneIds.has(x.id));
    state.sequence += doneIds.size; save();
    return state.queue.length ? 'partial' : 'sent';
  } finally { flushing = false; }
}
async function flushWithToasts(silentWhenNothing) {
  try {
    const s = await flush();
    if (s === 'sent') toast('Opérations transmises au logiciel PC.');
    else if (s === 'partial') toast('Une partie des opérations a été refusée par le PC : elles restent en attente.');
    else if (s === 'empty' && !silentWhenNothing) toast('Aucune opération en attente.');
    else if (s === 'unpaired') toast(silentWhenNothing ? 'Opération conservée sur le téléphone (PC non lié).' : 'PC non lié : scannez le QR Finance dans Réglages.');
    else if (s === 'cancelled') toast('Envoi annulé : opération conservée sur le téléphone.');
    return s;
  } catch (e) { state.error = e.message; save(); toast(`Conservée localement : ${e.message}`); return 'error'; }
}

/* ---------- Écrans ---------- */
function availableFor(s, feeId) {
  const fb = s?.feeBalances || {};
  if (Object.prototype.hasOwnProperty.call(fb, String(feeId))) return fb[String(feeId)];
  return s?.balance ?? null;   // null = inconnu
}
function studentSearch() {
  const q = ($('#studentSearch')?.value || '').trim().toLocaleLowerCase('fr'), box = $('#studentResults'); if (!box) return;
  const rows = q.length < 2 ? [] : state.students.filter(x => `${x.name} ${x.matricule} ${x.className}`.toLocaleLowerCase('fr').includes(q)).slice(0, 20);
  box.innerHTML = q.length < 2 ? '<div class="empty">Saisissez au moins deux caractères.</div>'
    : rows.length ? rows.map(x => `<button type="button" class="finance-student-result" data-id="${esc(x.id)}"><strong>${esc(x.name)}</strong><small>${esc(x.matricule)} · ${esc(x.className || 'Classe non renseignée')} · Solde : ${x.balance == null ? 'non disponible' : esc(money(x.balance))}</small></button>`).join('')
    : `<div class="empty">${state.students.length ? 'Aucun élève trouvé.' : 'Aucun élève en mémoire : touchez « Actualiser Supabase ».'}</div>`;
  box.querySelectorAll('[data-id]').forEach(b => b.onclick = () => {
    const s = state.students.find(x => String(x.id) === b.dataset.id); if (!s) return;
    $('#studentId').value = s.id;
    $('#studentName').textContent = `${s.name} · ${s.className || 'Classe non renseignée'} · Solde disponible : ${s.balance == null ? 'non disponible' : money(s.balance)}`;
    box.innerHTML = '';
  });
}
function renderDashboard() {
  layout('Tableau de bord', 'Synthèse locale de ce téléphone.', `<section class="stat-grid"><div class="stat"><span class="muted">Élèves en mémoire</span><strong>${state.students.length}</strong></div><div class="stat"><span class="muted">Opérations en attente</span><strong>${state.queue.length}</strong></div><div class="stat"><span class="muted">Dernière actualisation</span><strong>${state.lastSync ? esc(new Date(state.lastSync).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })) : '—'}</strong></div><div class="stat net"><span class="muted">Liaison PC</span><strong>${paired() ? 'Liée' : 'Non liée'}</strong></div></section><section class="card"><div class="actions"><button class="button button-gold" id="dashSync">Actualiser Supabase</button><button class="button button-primary" id="dashPay">Nouveau paiement</button></div>${state.error ? `<div class="notice warn" style="margin-top:14px">${esc(state.error)}<br>Les dernières données locales restent utilisables.</div>` : ''}</section>`);
  $('#dashSync').onclick = syncSupabaseSafe; $('#dashPay').onclick = () => { state.view = 'payment'; render(); };
}
function renderPayment() {
  const noData = !state.students.length;
  layout('Nouveau paiement', 'Le téléphone contrôle le solde du frais choisi puis conserve l’opération jusqu’à sa transmission au PC.', `<section class="card">${noData ? '<div class="notice warn" style="margin-bottom:14px">Aucun élève en mémoire. Touchez « Actualiser Supabase » (connexion Internet requise la première fois).</div>' : ''}<form id="paymentForm"><div class="field"><label for="studentSearch">Élève</label><input id="studentSearch" class="input" placeholder="Nom ou matricule" autocomplete="off"><div id="studentResults" class="finance-student-results"><div class="empty">Saisissez au moins deux caractères.</div></div><input type="hidden" id="studentId"><div id="studentName" class="notice">Aucun élève sélectionné.</div></div><div class="field"><label for="feeType">Frais</label><select id="feeType" class="input">${(state.fees.length ? state.fees : [{ id: 'SCOLARITE', label: 'Frais scolaires' }]).map(f => `<option value="${esc(f.id)}">${esc(f.label)}</option>`).join('')}</select></div><div class="field"><label for="amount">Montant</label><input id="amount" class="input" inputmode="decimal" required></div><div class="field"><label for="method">Mode</label><select id="method" class="input"><option>CASH</option><option>MOBILE_MONEY</option><option>BANQUE</option><option>AUTRE</option></select></div><button class="button button-gold" id="paySubmit">Enregistrer le paiement</button></form><p class="helper">Le paiement reste local si le PC est indisponible. Il ne part jamais directement vers Supabase.</p></section>`);
  $('#studentSearch').oninput = studentSearch;
  $('#paymentForm').onsubmit = async e => {
    e.preventDefault();
    const btn = $('#paySubmit'); if (btn.disabled) return;
    const s = state.students.find(x => String(x.id) === $('#studentId').value), amount = parseAmount($('#amount').value), feeId = $('#feeType').value;
    if (!s) return toast('Sélectionnez un élève.');
    if (!Number.isFinite(amount) || amount <= 0) return toast('Montant invalide.');
    const available = availableFor(s, feeId);
    if (available != null && amount > available) return toast(`Montant refusé : solde disponible ${money(available)}.`);
    btn.disabled = true;
    try {
      const row = { id: uid(), type: 'PAIEMENT', studentId: s.id, studentName: s.name, feeId, label: $('#feeType').selectedOptions[0].textContent, amount, method: $('#method').value, createdAt: new Date().toISOString() };
      state.queue.push(row); save();
      state.receipt = row;
      state.view = 'receipt';
      save();
      await flushWithToasts(true);
    } finally { render(); }
  };
}
function renderOther() {
  layout('Nouvelle opération', 'Les recettes, dépenses et salaires sont saisis localement puis transmis au PC.', `<section class="card"><form id="otherForm"><div class="field"><label for="otherType">Type</label><select id="otherType" class="input"><option value="RECETTE">Recette</option><option value="DEPENSE">Dépense</option><option value="SALAIRE">Salaire</option></select></div><div class="field"><label for="otherLabel">Libellé</label><input id="otherLabel" class="input" required></div><div class="field"><label for="otherAmount">Montant</label><input id="otherAmount" class="input" inputmode="decimal" required></div><div class="field"><label for="otherCategory">Catégorie ou période</label><input id="otherCategory" class="input"></div><div class="field"><label for="otherParty">Origine, bénéficiaire ou enseignant</label><input id="otherParty" class="input"></div><div class="field"><label for="otherMethod">Mode</label><select id="otherMethod" class="input"><option>CASH</option><option>MOBILE_MONEY</option><option>BANQUE</option><option>AUTRE</option></select></div><button class="button button-gold" id="otherSubmit">Enregistrer l’opération</button></form></section>`);
  $('#otherForm').onsubmit = async e => {
    e.preventDefault();
    const btn = $('#otherSubmit'); if (btn.disabled) return;
    const amount = parseAmount($('#otherAmount').value);
    if (!Number.isFinite(amount) || amount <= 0) return toast('Montant invalide.');
    btn.disabled = true;
    try {
      state.queue.push({ id: uid(), type: $('#otherType').value, label: $('#otherLabel').value.trim(), amount, category: $('#otherCategory').value.trim(), party: $('#otherParty').value.trim(), method: $('#otherMethod').value, createdAt: new Date().toISOString() });
      save();
      await flushWithToasts(true);
    } finally { state.view = 'queue'; render(); }
  };
}
function renderQueue() {
  const rows = state.queue.map(x => `<div class="flow-row"><span class="kind">${esc(x.type)}</span><span><strong>${esc(x.studentName || x.label)}</strong><br><small class="muted">${esc(new Date(x.createdAt).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }))} · ${esc(x.method)}</small></span><strong class="amount">${esc(money(x.amount))}</strong><button class="button button-outline" data-del="${esc(x.id)}" type="button">Retirer</button></div>`).join('');
  layout('Opérations en attente', 'Aucun historique financier général n’est affiché dans ce PWA.', `<section class="card"><strong>${state.queue.length} opération(s) en attente</strong><p class="helper">Elles seront transmises uniquement au logiciel PC après la liaison QR et le Wi‑Fi.</p>${rows ? `<div class="flow">${rows}</div>` : ''}<div class="actions" style="margin-top:14px"><button class="button button-primary" id="newOther">Recette, dépense ou salaire</button><button class="button button-outline" id="flush">Synchroniser avec le PC</button></div></section>`);
  $('#newOther').onclick = () => { state.view = 'other'; render(); };
  $('#flush').onclick = async () => { const b = $('#flush'); b.disabled = true; try { await flushWithToasts(false); } finally { render(); } };
  app.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { if (confirm('Retirer cette opération de la file ? Elle ne sera pas envoyée au PC.')) { state.queue = state.queue.filter(x => x.id !== b.dataset.del); save(); render(); } });
}
function applyPairing(raw) {
  try {
    const p = typeof raw === 'string' ? JSON.parse(raw) : raw;
    const endpoint = (p.endpoints || [])[0];
    if (!p.pairing_id || !p.device_secret || !endpoint) throw Error('QR Finance incomplet.');
    if (state.queue.length && !confirm('Des opérations sont en attente. Changer d’établissement les supprimera. Continuer ?')) return;
    state.queue = []; state.school = null; state.students = []; state.fees = []; state.lastSync = ''; state.error = ''; state.sequence = 0;
    state.pair = {
      pcBase: endpoint.replace(/\/$/, '') + (p.api_path || '/api/finance-mobile'), pcToken: p.token || '', secret: p.device_secret,
      deviceId: `PWA-FIN-${crypto.randomUUID().replaceAll('-', '').slice(0, 20)}`, registered: false, pairingId: p.pairing_id,
      supabaseUrl: p.supabase_url || p.supabaseUrl || '', supabaseKey: p.supabase_publishable_key || p.supabasePublishableKey || '', mobileToken: p.mobile_token || p.mobileToken || ''
    };
    save();
    registerDevice().then(() => toast('PWA Finance lié au PC.'), e => toast(`Liaison enregistrée ; PC non joint pour l’instant : ${e.message}`));
    toast('Établissement lié. Actualisation en cours…');
    state.view = 'dashboard'; render();
    if (config().url) syncSupabaseSafe();
  } catch (e) { toast(`QR invalide : ${e.message}`); }
}
async function startPairingScan() {
  const video = $('#pairingVideo'), status = $('#pairingStatus'); if (!video) return;
  try {
    if (!('BarcodeDetector' in window)) throw Error('Scanner indisponible sur ce navigateur : collez le contenu du QR.');
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } } });
    video.hidden = false; video.srcObject = stream; status.textContent = 'Présentez le QR affiché dans ELIMU PC devant la caméra.';
    const detector = new BarcodeDetector({ formats: ['qr_code'] });
    const loop = async () => {
      if (!$('#pairingVideo')) { stream.getTracks().forEach(t => t.stop()); return; }
      try { const codes = await detector.detect(video); if (codes[0]?.rawValue) { stream.getTracks().forEach(t => t.stop()); video.srcObject = null; video.hidden = true; applyPairing(codes[0].rawValue); return; } } catch { }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  } catch (e) { status.textContent = e.message; }
}
function renderSettings() {
  const c = config();
  layout('Connexion de l’établissement', 'Le QR est enregistré une seule fois et ne change que si vous en scannez un autre.', `<section class="card"><div class="notice" style="margin-bottom:14px">Liaison PC : <strong>${paired() ? 'active' : 'absente'}</strong>${paired() ? ` · ${esc(state.pair.pcBase)}` : ''}<br>Supabase : <strong>${c.url && c.key ? 'configuré' : 'non configuré'}</strong></div><div class="actions"><button class="button button-gold" type="button" id="scanPairing">Scanner le QR du logiciel PC</button></div><video id="pairingVideo" class="pairing-video" autoplay muted playsinline hidden></video><div id="pairingStatus" class="helper" style="margin-top:10px">Le QR est affiché dans ELIMU PC (Finance mobile).</div><div class="field" style="margin-top:15px"><label for="pairing">Ou coller le contenu du QR Finance</label><textarea id="pairing" class="input" rows="5" placeholder="{&quot;type&quot;:&quot;ELIMU_FINANCE_PAIRING&quot;,…}"></textarea></div><button class="button button-outline" id="applyPairing" type="button">Enregistrer la liaison</button><p class="helper">Le nouveau QR remplace l’établissement courant. Les paiements en attente doivent être traités avant ce changement.</p></section><section class="card"><h2>Connexion Supabase (manuelle)</h2><p class="helper">À remplir seulement si le QR ou la configuration de l’établissement ne la fournit pas. Clé publishable uniquement, jamais de clé service_role.</p><div class="field"><label for="mUrl">URL Supabase</label><input id="mUrl" class="input" type="url" value="${esc(state.manual?.url || '')}" placeholder="https://xxxx.supabase.co"></div><div class="field"><label for="mKey">Clé publique (publishable)</label><input id="mKey" class="input" type="password" value="${esc(state.manual?.key || '')}" autocomplete="off"></div><div class="field"><label for="mToken">Jeton mobile (si fourni)</label><input id="mToken" class="input" type="password" value="${esc(state.manual?.token || '')}" autocomplete="off"></div><div class="actions"><button class="button button-primary" id="saveManual" type="button">Enregistrer et actualiser</button><button class="button button-outline" id="unpair" type="button">Délier ce téléphone</button></div></section>`);
  $('#applyPairing').onclick = () => applyPairing($('#pairing').value);
  $('#scanPairing').onclick = startPairingScan;
  $('#saveManual').onclick = () => { state.manual = { url: $('#mUrl').value.trim(), key: $('#mKey').value.trim(), token: $('#mToken').value.trim() }; save(); toast('Connexion Supabase enregistrée.'); syncSupabaseSafe(); };
  $('#unpair').onclick = () => { if (!confirm(state.queue.length ? 'Des opérations sont en attente : elles seront perdues. Délier quand même ?' : 'Délier ce téléphone du PC ?')) return; state.pair = null; state.queue = []; state.sequence = 0; save(); toast('Téléphone délié.'); render(); };
}
function render() {
  const nav = state.view === 'other' ? 'operations' : state.view === 'queue' ? 'operations' : state.view;
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('active', b.dataset.view === nav));
  // Réglages seulement au premier lancement (rien de configuré) ou à la demande.
  if (state.view === 'settings' || (!state.school && !state.pair && !config().url)) return renderSettings();
  if (state.view === 'payment') renderPayment();
  else if (state.view === 'receipt' && state.receipt) renderReceipt(state.receipt);
  else if (state.view === 'queue') renderQueue();
  else if (state.view === 'other') renderOther();
  else renderDashboard();
}

/* ---------- Démarrage ---------- */
document.querySelectorAll('#nav button').forEach(b => b.onclick = () => { state.view = b.dataset.view === 'operations' ? 'queue' : b.dataset.view; save(); render(); });
$('#syncSupabase').onclick = syncSupabaseSafe;
$('#syncPc').onclick = async () => { const b = $('#syncPc'); b.disabled = true; try { await flushWithToasts(false); } finally { b.disabled = false; if (state.view === 'queue') render(); } };
updateNetworkBadge();
render();
if (config().url && navigator.onLine) syncSupabaseSafe();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => { });
