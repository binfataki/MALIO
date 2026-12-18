/* ELIMU Finance PWA — app-v2 (version corrigée) */
const $ = s => document.querySelector(s), app = $('#app'), KEY = 'elimu.finance.v2';
const cfg = window.ELIMU_FINANCE_CONFIG || {};

/* ---------- État persistant (tolérant aux données corrompues / quota plein) ---------- */
function loadSaved() {
  try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' ? v : {}; }
  catch { return {}; }
}
const state = Object.assign({ school: null, students: [], fees: [], queue: [], receipts: [], manual: null, lastSync: '', error: '', view: 'dashboard' }, loadSaved());
if (!Array.isArray(state.students)) state.students = [];
if (!Array.isArray(state.fees)) state.fees = [];
if (!Array.isArray(state.queue)) state.queue = [];
if (!Array.isArray(state.receipts)) state.receipts = [];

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

/* Supabase est configuré par shared-config.js ; aucune liaison PC n'est nécessaire. */
const config = () => ({
  url: state.manual?.url || cfg.supabaseUrl || '',
  key: state.manual?.key || cfg.supabasePublishableKey || '',
  token: state.manual?.token || cfg.mobilePwaToken || ''
});

function layout(title, sub, body) {
  app.innerHTML = `<section class="hero"><div><div class="eyebrow">${esc(state.school?.name || 'Établissement')}</div><h1>${title}</h1><p class="muted">${sub}</p></div><span class="badge source">${config().url ? 'Supabase configuré' : 'Supabase non configuré'}</span></section>${body}`;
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
  layout('Reçu provisoire', 'Le paiement et son reçu sont conservés sur ce téléphone.', `<section class="card receipt-screen"><div class="actions no-print"><button class="button button-gold" id="printReceipt" type="button">Imprimer le reçu</button><button class="button button-outline" id="receiptBack" type="button">Nouveau paiement</button></div><div id="receiptPaper">${receiptMarkup(row)}</div><p class="helper no-print">Ce reçu provisoire reste conservé dans l’historique de la PWA.</p></section>`);
  $('#printReceipt').onclick = () => window.print();
  $('#receiptBack').onclick = () => { state.receipt = null; state.view = 'payment'; save(); render(); };
}

/* ---------- Écrans ---------- */
function availableFor(s, feeId) {
  const fb = s?.feeBalances || {};
  const remote = Object.prototype.hasOwnProperty.call(fb, String(feeId)) ? fb[String(feeId)] : s?.balance ?? null;
  if (remote == null) return null;
  const local = state.queue.filter(x => x.type === 'PAIEMENT' && String(x.studentId) === String(s.id) && String(x.feeId) === String(feeId)).reduce((sum, x) => sum + Number(x.amount || 0), 0);
  return Math.max(0, Number(remote) - local);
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
  layout('Tableau de bord', 'Toutes les opérations et tous les reçus restent conservés sur ce téléphone.', `<section class="stat-grid"><div class="stat"><span class="muted">Élèves en mémoire</span><strong>${state.students.length}</strong></div><div class="stat"><span class="muted">Opérations conservées</span><strong>${state.queue.length}</strong></div><div class="stat"><span class="muted">Reçus conservés</span><strong>${state.receipts.length}</strong></div><div class="stat net"><span class="muted">Source des références</span><strong>${config().url ? 'Supabase' : 'Locale'}</strong></div></section><section class="card"><div class="actions"><button class="button button-gold" id="dashSync">Actualiser Supabase</button><button class="button button-primary" id="dashPay">Nouveau paiement</button></div>${state.error ? `<div class="notice warn" style="margin-top:14px">${esc(state.error)}<br>Les dernières données locales restent utilisables.</div>` : ''}</section>`);
  $('#dashSync').onclick = syncSupabaseSafe; $('#dashPay').onclick = () => { state.view = 'payment'; render(); };
}
function renderPayment() {
  const noData = !state.students.length;
  layout('Nouveau paiement', 'Le téléphone vérifie le solde connu puis conserve localement le paiement et son reçu provisoire.', `<section class="card">${noData ? '<div class="notice warn" style="margin-bottom:14px">Aucun élève en mémoire. Touchez « Actualiser Supabase » (connexion Internet requise la première fois).</div>' : ''}<form id="paymentForm"><div class="field"><label for="studentSearch">Élève</label><input id="studentSearch" class="input" placeholder="Nom ou matricule" autocomplete="off"><div id="studentResults" class="finance-student-results"><div class="empty">Saisissez au moins deux caractères.</div></div><input type="hidden" id="studentId"><div id="studentName" class="notice">Aucun élève sélectionné.</div></div><div class="field"><label for="feeType">Frais</label><select id="feeType" class="input">${(state.fees.length ? state.fees : [{ id: 'SCOLARITE', label: 'Frais scolaires' }]).map(f => `<option value="${esc(f.id)}">${esc(f.label)}</option>`).join('')}</select></div><div class="field"><label for="amount">Montant</label><input id="amount" class="input" inputmode="decimal" required></div><div class="field"><label for="method">Mode</label><select id="method" class="input"><option>CASH</option><option>MOBILE_MONEY</option><option>BANQUE</option><option>AUTRE</option></select></div><button class="button button-gold" id="paySubmit">Enregistrer le paiement</button></form><p class="helper">Le paiement est conservé sur ce téléphone et n’est jamais envoyé directement à Supabase.</p></section>`);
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
      state.receipts.push(row);
      state.receipt = row;
      state.view = 'receipt';
      save();
    } finally { render(); }
  };
}
function renderOther() {
  layout('Nouvelle opération', 'Les recettes, dépenses et salaires sont conservés localement dans ce téléphone.', `<section class="card"><form id="otherForm"><div class="field"><label for="otherType">Type</label><select id="otherType" class="input"><option value="RECETTE">Recette</option><option value="DEPENSE">Dépense</option><option value="SALAIRE">Salaire</option></select></div><div class="field"><label for="otherLabel">Libellé</label><input id="otherLabel" class="input" required></div><div class="field"><label for="otherAmount">Montant</label><input id="otherAmount" class="input" inputmode="decimal" required></div><div class="field"><label for="otherCategory">Catégorie ou période</label><input id="otherCategory" class="input"></div><div class="field"><label for="otherParty">Origine, bénéficiaire ou enseignant</label><input id="otherParty" class="input"></div><div class="field"><label for="otherMethod">Mode</label><select id="otherMethod" class="input"><option>CASH</option><option>MOBILE_MONEY</option><option>BANQUE</option><option>AUTRE</option></select></div><button class="button button-gold" id="otherSubmit">Enregistrer l’opération</button></form></section>`);
  $('#otherForm').onsubmit = async e => {
    e.preventDefault();
    const btn = $('#otherSubmit'); if (btn.disabled) return;
    const amount = parseAmount($('#otherAmount').value);
    if (!Number.isFinite(amount) || amount <= 0) return toast('Montant invalide.');
    btn.disabled = true;
    try {
      state.queue.push({ id: uid(), type: $('#otherType').value, label: $('#otherLabel').value.trim(), amount, category: $('#otherCategory').value.trim(), party: $('#otherParty').value.trim(), method: $('#otherMethod').value, createdAt: new Date().toISOString() });
      save();
    } finally { state.view = 'queue'; render(); }
  };
}
function renderQueue() {
  const rows = state.queue.slice().reverse().map(x => `<div class="flow-row"><span class="kind">${esc(x.type)}</span><span><strong>${esc(x.studentName || x.label)}</strong><br><small class="muted">${esc(new Date(x.createdAt).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }))} · ${esc(x.method)} · CONSERVÉE</small></span><strong class="amount">${esc(money(x.amount))}</strong>${x.type === 'PAIEMENT' ? `<button class="button button-outline" data-receipt="${esc(x.id)}" type="button">Voir reçu</button>` : ''}</div>`).join('');
  layout('Historique des opérations', 'Les opérations restent conservées sur ce téléphone jusqu’à leur reprise dans ELIMU PC.', `<section class="card"><strong>${state.queue.length} opération(s) conservée(s)</strong><p class="helper">Aucune opération n’est envoyée au PC ou à Supabase depuis cette PWA.</p>${rows ? `<div class="flow">${rows}</div>` : '<div class="empty">Aucune opération enregistrée.</div>'}<div class="actions" style="margin-top:14px"><button class="button button-primary" id="newOther">Recette, dépense ou salaire</button></div></section>`);
  $('#newOther').onclick = () => { state.view = 'other'; render(); };
  app.querySelectorAll('[data-receipt]').forEach(b => b.onclick = () => { const row = state.receipts.find(x => x.id === b.dataset.receipt) || state.queue.find(x => x.id === b.dataset.receipt); if (row) { state.receipt = row; state.view = 'receipt'; save(); render(); } });
}
function renderSettings() {
  const c = config();
  layout('Réglages', 'Les références de paiement sont actualisées depuis Supabase. Les opérations restent locales.', `<section class="card"><div class="notice">Supabase : <strong>${c.url && c.key ? 'configuré par shared-config' : 'non configuré'}</strong></div><p class="helper">Cette PWA ne se connecte pas au PC et n’envoie aucune opération. Utilisez « Actualiser Supabase » pour charger les élèves, les frais et les paiements déjà enregistrés.</p><div class="actions"><button class="button button-gold" id="settingsSync" type="button">Actualiser Supabase</button></div></section><section class="card"><h2>Conservation locale</h2><p class="helper">${state.queue.length} opération(s) et ${state.receipts.length} reçu(s) sont conservés sur ce téléphone. Ils servent de notes à reprendre ensuite dans ELIMU PC.</p></section>`);
  $('#settingsSync').onclick = syncSupabaseSafe;
}
function render() {
  const nav = state.view === 'other' ? 'operations' : state.view === 'queue' ? 'operations' : state.view;
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('active', b.dataset.view === nav));
  // Réglages seulement au premier lancement (rien de configuré) ou à la demande.
  if (state.view === 'settings' || (!state.school && !config().url)) return renderSettings();
  if (state.view === 'payment') renderPayment();
  else if (state.view === 'receipt' && state.receipt) renderReceipt(state.receipt);
  else if (state.view === 'queue') renderQueue();
  else if (state.view === 'other') renderOther();
  else renderDashboard();
}

/* ---------- Démarrage ---------- */
document.querySelectorAll('#nav button').forEach(b => b.onclick = () => { state.view = b.dataset.view === 'operations' ? 'queue' : b.dataset.view; save(); render(); });
$('#syncSupabase').onclick = syncSupabaseSafe;
updateNetworkBadge();
render();
if (config().url && navigator.onLine) syncSupabaseSafe();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => { });
