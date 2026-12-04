/* Tableau de bord des Veilleuses : lit /api/admin/* et calcule les chiffres selon la période choisie. */
const F = window.FRANCE;
const SVGNS = 'http://www.w3.org/2000/svg';
const $ = (id) => document.getElementById(id);
const nf = (n) => n.toLocaleString('fr-FR');
const OUTRE_MER = 'Outre-mer';

let data = { points: [], abonnes: [] };
let subs = [];
let jours = 30; // 0 = depuis le début

/* ---------- Appels à l'API ---------- */
function csrf() {
  const m = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);
  return m ? decodeURIComponent(m[1]) : '';
}
async function api(url, options = {}) {
  const res = await fetch(url, { credentials: 'same-origin', ...options,
    headers: { 'X-XSRF-TOKEN': csrf(), ...(options.headers || {}) } });
  // Session expirée : Spring renvoie la page de connexion au lieu du JSON
  if (res.redirected || (res.headers.get('content-type') || '').includes('text/html')) {
    location.href = '/connexion'; throw new Error('non connecté');
  }
  if (!res.ok) throw new Error(res.status);
  return res.status === 204 ? null : res.json();
}

/* ---------- Dates ---------- */
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
function parseIso(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
const fmtJour = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });
const fmtJourLong = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });

/** Bornes de la période choisie et de la période précédente (même durée). */
function periode() {
  const aujourdhui = new Date(); aujourdhui.setHours(0, 0, 0, 0);
  if (!jours) {
    const premier = [...data.points.map((p) => p.jour), ...data.abonnes.map((a) => a.jour)].sort()[0];
    return { debut: premier ? parseIso(premier) : aujourdhui, fin: aujourdhui, avant: null };
  }
  const debut = addDays(aujourdhui, -(jours - 1));
  return { debut, fin: aujourdhui, avant: { debut: addDays(debut, -jours), fin: addDays(debut, -1) } };
}
const dans = (jour, p) => jour >= iso(p.debut) && jour <= iso(p.fin);

/* ---------- Agrégats ---------- */
function regionDe(dep) { return F.deps[dep] ? F.regions[F.deps[dep].r].nom : OUTRE_MER; }
function somme(liste) { return liste.reduce((a, x) => a + x.n, 0); }

/* ---------- Rendu ---------- */
function rendre() {
  const p = periode();
  const ptsP = data.points.filter((x) => dans(x.jour, p));
  const subsP = data.abonnes.filter((x) => dans(x.jour, p));
  const libelle = jours ? `sur ${jours} jours` : 'depuis le début';

  // Chiffres clés
  const total = somme(data.points);
  $('kTotal').textContent = nf(total);
  $('kTotalSub').textContent = total ? `dont ${nf(somme(data.points.filter((x) => !F.deps[x.departement])))} en Outre-mer` : 'Aucun point pour l’instant';
  const nouveaux = somme(ptsP);
  $('kNew').textContent = nf(nouveaux);
  if (p.avant) {
    const avant = somme(data.points.filter((x) => dans(x.jour, p.avant)));
    const sub = $('kNewSub');
    if (!avant) sub.textContent = `${libelle} · pas de point la période précédente`;
    else {
      const ev = Math.round(((nouveaux - avant) / avant) * 100);
      sub.innerHTML = `${libelle} · <span class="${ev >= 0 ? 'up' : 'down'}">${ev >= 0 ? '+' : ''}${ev} %</span> vs les ${jours} jours d’avant`;
    }
  } else $('kNewSub').textContent = libelle;
  const deps = new Set(ptsP.filter((x) => F.deps[x.departement]).map((x) => x.departement));
  $('kDeps').textContent = `${deps.size} / 96`;
  const regs = new Set([...deps].map(regionDe));
  $('kDepsSub').textContent = `${regs.size} région${regs.size > 1 ? 's' : ''} sur 13 · ${libelle}`;
  $('kSubs').textContent = nf(subs.length);
  const nouveauxSubs = somme(subsP);
  $('kSubsSub').textContent = `+${nf(nouveauxSubs)} ${libelle}` + (nouveaux ? ` · ${Math.round((nouveauxSubs / nouveaux) * 100)} % des nouvelles veilleuses` : '');

  rendreCourbe(p, ptsP);
  const parDep = {};
  for (const x of ptsP) parDep[x.departement] = (parDep[x.departement] || 0) + x.n;
  rendreCarte(parDep);
  rendreRegions(parDep, nouveaux);
  rendreTop(parDep);
}

function rendreCourbe(p, ptsP) {
  const el = $('trend'); el.replaceChildren();
  const nbJours = Math.round((p.fin - p.debut) / 864e5) + 1;
  const parSemaine = nbJours > 120;
  $('trendTitle').textContent = parSemaine ? 'Veilleuses par semaine' : 'Veilleuses par jour';
  $('trendNote').textContent = parSemaine ? 'Regroupé par semaine (lundi → dimanche)' : '';
  // Une case par jour (ou par semaine), y compris les jours sans point
  const cases = [], index = {};
  for (let d = new Date(p.debut); d <= p.fin; d = addDays(d, 1)) {
    let cle = iso(d), debut = d;
    if (parSemaine) { debut = addDays(d, -((d.getDay() + 6) % 7)); cle = iso(debut); }
    if (!(cle in index)) { index[cle] = cases.length; cases.push({ cle, debut, n: 0 }); }
  }
  for (const x of ptsP) {
    let cle = x.jour;
    if (parSemaine) { const d = parseIso(x.jour); cle = iso(addDays(d, -((d.getDay() + 6) % 7))); }
    if (cle in index) cases[index[cle]].n += x.n;
  }
  if (!cases.some((c) => c.n)) { el.innerHTML = '<p class="empty">Aucune veilleuse sur cette période.</p>'; return; }

  const W = 1100, H = 240, m = { t: 12, r: 8, b: 26, l: 36 };
  const max = Math.max(...cases.map((c) => c.n));
  const pas = Math.max(1, Math.ceil(max / 4));
  const top = pas * Math.ceil(max / pas);
  const y = (v) => m.t + (H - m.t - m.b) * (1 - v / top);
  const bw = (W - m.l - m.r) / cases.length;
  const svg = mk('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Nombre de veilleuses ${parSemaine ? 'par semaine' : 'par jour'}` }, el);
  for (let v = 0; v <= top; v += pas) {
    mk('line', { class: 'gridline', x1: m.l, x2: W - m.r, y1: y(v), y2: y(v) }, svg);
    mk('text', { class: 'axis', x: m.l - 8, y: y(v) + 4, 'text-anchor': 'end' }, svg).textContent = nf(v);
  }
  const gap = bw > 6 ? 2 : 0.5;
  const etiquettes = Math.max(1, Math.ceil(cases.length / 8));
  cases.forEach((c, i) => {
    const x = m.l + i * bw;
    const hit = mk('rect', { class: 'hit', x, y: m.t, width: bw, height: H - m.t - m.b }, svg);
    if (c.n) {
      const h = Math.max(1, y(0) - y(c.n)), r = Math.min(4, (bw - gap) / 2);
      mk('path', { class: 'bar', d: barre(x + gap / 2, y(0), bw - gap, h, r) }, svg);
    } else mk('rect', { class: 'bar', x, y: 0, width: 0, height: 0 }, svg);
    if (i % etiquettes === 0) mk('text', { class: 'axis', x: x + bw / 2, y: H - 8, 'text-anchor': 'middle' }, svg).textContent = fmtJour.format(c.debut);
    const quand = parSemaine ? `Semaine du ${fmtJour.format(c.debut)}` : fmtJourLong.format(c.debut);
    tooltip(hit, () => `${quand}<br><b>${nf(c.n)}</b> veilleuse${c.n > 1 ? 's' : ''}`);
  });
}
/** Barre aux coins supérieurs arrondis, posée sur l'axe. */
function barre(x, base, w, h, r) {
  r = Math.min(r, h);
  return `M${x},${base}V${base - h + r}Q${x},${base - h} ${x + r},${base - h}H${x + w - r}Q${x + w},${base - h} ${x + w},${base - h + r}V${base}Z`;
}

let carte = null;
function rendreCarte(parDep) {
  const svg = $('map');
  if (!carte) {
    svg.setAttribute('viewBox', `-6 -6 ${F.w + 12} ${F.h + 12}`);
    carte = {};
    for (const [code, d] of Object.entries(F.deps)) carte[code] = mk('path', { class: 'dep', d: d.d }, svg);
    for (const r of F.regions) mk('path', { class: 'reg', d: r.d }, svg);
  }
  const seuils = paliers(Object.entries(parDep).filter(([k]) => F.deps[k]).map(([, v]) => v));
  for (const [code, path] of Object.entries(carte)) {
    const n = parDep[code] || 0;
    path.style.fill = n ? `var(--s${5 - seuils.length + seuils.findIndex((s) => n <= s.max) + 1})` : 'var(--empty)';
    tooltip(path, () => `<b>${F.deps[code].nom}</b> (${code})<br>${nf(n)} veilleuse${n > 1 ? 's' : ''}`);
  }
  const lg = $('mapLegend'); lg.replaceChildren();
  lg.insertAdjacentHTML('beforeend', '<i style="background:var(--empty)"></i> 0 ');
  seuils.forEach((s, i) => lg.insertAdjacentHTML('beforeend', `<i style="background:var(--s${5 - seuils.length + i + 1})"></i> ${s.label} `));
}
/** Jusqu'à 5 paliers calculés sur la répartition réelle (quantiles), pour qu'un département très actif n'écrase pas les autres. */
function paliers(valeurs) {
  const v = valeurs.filter((x) => x > 0).sort((a, b) => a - b);
  if (!v.length) return [];
  const bornes = [];
  for (let i = 1; i <= 5; i++) {
    const b = v[Math.min(v.length - 1, Math.ceil((v.length * i) / 5) - 1)];
    if (!bornes.length || b > bornes[bornes.length - 1]) bornes.push(b);
  }
  let prev = 0;
  return bornes.map((hi) => { const p = { max: hi, label: prev + 1 === hi ? `${hi}` : `${prev + 1}–${hi}` }; prev = hi; return p; });
}

function rendreRegions(parDep, total) {
  const parReg = {};
  for (const r of F.regions) parReg[r.nom] = 0;
  parReg[OUTRE_MER] = 0;
  for (const [d, n] of Object.entries(parDep)) parReg[regionDe(d)] += n;
  const lignes = Object.entries(parReg).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const max = Math.max(1, ...lignes.map((l) => l[1]));
  $('regions').innerHTML = lignes.map(([nom, n]) => `
    <div class="r"><span>${nom}</span>
      <div class="track" aria-hidden="true"><div class="fill" style="width:${n ? Math.max(1, (n / max) * 100) : 0}%"></div></div>
      <span class="v">${nf(n)}<small>${total ? Math.round((n / total) * 100) + ' %' : ''}</small></span></div>`).join('');
}

function rendreTop(parDep) {
  const lignes = Object.entries(parDep).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const nom = (d) => (F.deps[d] ? F.deps[d].nom : { 971: 'Guadeloupe', 972: 'Martinique', 973: 'Guyane', 974: 'La Réunion', 976: 'Mayotte' }[d] || `Outre-mer (${d})`);
  $('topDeps').querySelector('tbody').innerHTML = lignes.length
    ? lignes.map(([d, n], i) => `<tr><td>${i + 1}</td><td>${nom(d)} <span class="muted">(${d})</span></td><td>${regionDe(d)}</td><td class="num">${nf(n)}</td></tr>`).join('')
    : '<tr><td colspan="4" class="muted">Aucune veilleuse sur cette période.</td></tr>';
}

function rendreAbonnes() {
  const q = $('search').value.trim().toLowerCase();
  const liste = q ? subs.filter((s) => s.email.includes(q)) : subs;
  const tbody = $('subs').querySelector('tbody');
  tbody.replaceChildren();
  for (const s of liste.slice(0, 500)) {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td></td><td>${s.date}</td><td class="muted">${s.versionConsentement || '–'}</td><td class="num"><button type="button" class="del">Supprimer</button></td>`;
    tr.firstChild.textContent = s.email;
    tr.querySelector('.del').addEventListener('click', () => supprimer(s));
    tbody.appendChild(tr);
  }
  if (!liste.length) tbody.innerHTML = `<tr><td colspan="4" class="muted">${subs.length ? 'Aucune adresse ne correspond.' : 'Personne ne s’est encore abonné.'}</td></tr>`;
  $('subsCount').textContent = `${nf(liste.length)} adresse${liste.length > 1 ? 's' : ''}${q ? ' trouvée' + (liste.length > 1 ? 's' : '') : ''}` + (liste.length > 500 ? ' (500 premières affichées, tout est dans l’export)' : '');
}

async function supprimer(s) {
  if (!confirm(`Supprimer définitivement ${s.email} de la liste ?`)) return;
  try {
    await api(`/api/admin/abonnes/${s.id}`, { method: 'DELETE' });
    subs = subs.filter((x) => x.id !== s.id);
    rendreAbonnes(); rendre(); toast(`${s.email} a été supprimé.`);
  } catch (e) { toast('La suppression a échoué.'); }
}

/* ---------- Petits outils ---------- */
function mk(tag, attrs, parent) {
  const n = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  parent.appendChild(n); return n;
}
const tip = $('tip');
function tooltip(el, html) {
  el.onmousemove = (e) => { tip.innerHTML = html(); tip.hidden = false; tip.style.left = e.clientX + 'px'; tip.style.top = e.clientY + 'px'; };
  el.onmouseleave = () => { tip.hidden = true; };
}
let toastTimer;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), 3000); }

/* ---------- Démarrage ---------- */
document.querySelectorAll('.periods button').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.periods button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  jours = Number(b.dataset.days); rendre();
}));
$('search').addEventListener('input', rendreAbonnes);
$('logout').addEventListener('click', async () => {
  await fetch('/logout', { method: 'POST', credentials: 'same-origin', headers: { 'X-XSRF-TOKEN': csrf() } }).catch(() => {});
  location.href = '/connexion?deconnecte';
});

(async () => {
  try {
    const [stats, abonnes, moi] = await Promise.all([api('/api/admin/stats'), api('/api/admin/abonnes'), api('/api/admin/moi')]);
    data = stats; subs = abonnes;
    $('who').textContent = `Connecté : ${moi.utilisateur}`;
    rendre(); rendreAbonnes();
  } catch (e) {
    if (e.message !== 'non connecté') toast('Impossible de charger les données.');
  }
})();
