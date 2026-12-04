/* Les Veilleuses — logique du site
 * Aucune dépendance : HTML + SVG + JavaScript.
 *
 * CONFIGURATION ------------------------------------------------------------
 * Tout se règle dans config.js (window.VEILLEUSES) :
 *   apiUrl   : adresse du backend Spring Boot, ex. "https://api.lesveilleuses.fr".
 *              null = mode démo (données inventées, rien n'est enregistré).
 *              ""   = backend sur le même domaine que le site.
 *   videoSrc : fichier vidéo (mp4/webm). Vide = animation de démonstration de 3 s.
 */
const CONFIG = { apiUrl: null, videoSrc: '', ...(window.VEILLEUSES || {}) };
const API = (CONFIG.apiUrl || '').replace(/\/$/, '');
const DEMO = CONFIG.apiUrl === null || CONFIG.apiUrl === undefined;
const SVGNS = 'http://www.w3.org/2000/svg';
const F = window.FRANCE;
const $ = (id) => document.getElementById(id);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, reduceMotion ? Math.min(ms, 150) : ms));
const STORAGE_KEY = 'veilleuse-point';

/* ---------- Codes postaux ---------- */
const OUTRE_MER = ['971', '972', '973', '974', '975', '976', '977', '978', '984', '986', '987', '988'];

/** Renvoie { dept, outreMer } ou null si le code est invalide. */
function departementDepuisCodePostal(raw) {
  const v = String(raw).trim().toUpperCase();
  if (/^2[AB]\d{3}$/.test(v)) return { dept: v.slice(0, 2), outreMer: false };
  if (!/^\d{5}$/.test(v)) return null;
  const d3 = v.slice(0, 3);
  if (v.startsWith('97') || v.startsWith('98')) return OUTRE_MER.includes(d3) ? { dept: d3, outreMer: true } : null;
  if (v.startsWith('20')) return { dept: Number(v[2]) <= 1 ? '2A' : '2B', outreMer: false };
  const d = v.slice(0, 2);
  return F.deps[d] ? { dept: d, outreMer: false } : null;
}

/* ---------- Données (API ou démo) ---------- */
function rng(seed) { // mulberry32 : aléatoire reproductible
  return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function hash(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }

const api = {
  async stats() {
    if (DEMO) {
      const r = rng(42), departements = {};
      for (const code of Object.keys(F.deps)) departements[code] = Math.floor(r() * (code === '75' ? 14 : 5));
      return { departements, outreMer: 9 };
    }
    const res = await fetch(API + '/api/points');
    if (!res.ok) throw new Error('stats');
    return res.json();
  },
  async allumer(codePostal, email, consentement) {
    if (DEMO) { await wait(300); return { ok: true }; }
    const res = await fetch(API + '/api/points', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ codePostal, email: email || null, consentement }),
    });
    if (res.ok) return { ok: true };
    const body = await res.json().catch(() => ({}));
    return { ok: false, erreur: body.erreur || (res.status === 429 ? 'Trop de tentatives, réessayez plus tard.' : 'Une erreur est survenue, réessayez.') };
  },
};

/* ---------- Carte ---------- */
const map = { svg: $('map'), zoom: null, dots: null, hl: null, me: null, meHalo: null, counts: {}, outreMer: 0, regionInfoIndex: null };

function el(tag, attrs = {}, parent) {
  const n = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (parent) parent.appendChild(n);
  return n;
}
function rings(d) {
  return d.split('M').slice(1).map((p) => p.replace('Z', '').split('L').map((xy) => xy.split(',').map(Number)));
}
function inside([x, y], rs) {
  let c = false;
  for (const r of rs) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
const deptRings = {};
for (const [code, d] of Object.entries(F.deps)) {
  const rs = rings(d.d), xs = rs.flat().map((p) => p[0]), ys = rs.flat().map((p) => p[1]);
  deptRings[code] = { rs, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
}
/** Point aléatoire (mais stable) à l'intérieur d'un département. */
function pointDans(code, i) {
  const { rs, box } = deptRings[code], r = rng(hash(code + ':' + i));
  for (let k = 0; k < 40; k++) {
    const p = [box[0] + r() * (box[2] - box[0]), box[1] + r() * (box[3] - box[1])];
    if (inside(p, rs)) return p;
  }
  return F.deps[code].c;
}

function dessinerCarte() {
  const s = map.svg;
  s.setAttribute('viewBox', `-10 -10 ${F.w + 20} ${F.h + 20}`);
  map.zoom = el('g', { class: 'zoom' }, s);
  const relief = el('g', { filter: 'url(#rough)' }, map.zoom);
  F.regions.forEach((r, i) => {
    const p = el('path', { d: r.d, class: `reg r${i % 5}`, tabindex: 0, role: 'button', 'aria-label': `Voir les informations pour ${r.nom}` }, relief);
    el('title', {}, p).textContent = r.nom;
    p.addEventListener('click', () => afficherInfosRegion(i));
    p.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        afficherInfosRegion(i);
      }
    });
  });
  map.hl = el('path', { class: 'hl', d: 'M0 0' }, relief);
  map.dots = el('g', { class: 'dots' }, map.zoom);
  map.meHalo = el('circle', { class: 'me-halo', r: 6, opacity: 0 }, map.zoom);
  map.me = el('circle', { class: 'me', r: 6, opacity: 0 }, map.zoom);
}

function dessinerPoints() {
  map.dots.replaceChildren();
  const frag = document.createDocumentFragment();
  for (const [code, n] of Object.entries(map.counts)) {
    if (!F.deps[code]) continue;
    for (let i = 0; i < Math.min(n, 400); i++) { // 400 points max dessinés par département
      const [x, y] = pointDans(code, i);
      frag.appendChild(el('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: 2.8 }));
    }
  }
  map.dots.appendChild(frag);
}

function majCompteur() {
  const total = Object.values(map.counts).reduce((a, b) => a + b, 0);
  $('count').textContent = total.toLocaleString('fr-FR');
  $('domLine').textContent = `+ ${map.outreMer.toLocaleString('fr-FR')} en Outre-mer` + ((DEMO || map.demonstration) ? ' · données de démonstration' : '');
  majInfosRegion();
}

function majInfosRegion() {
  const index = map.regionInfoIndex;
  if (index === null) return;
  const region = F.regions[index];
  const total = Object.entries(map.counts).reduce((sum, [code, count]) => (
    sum + (F.deps[code]?.r === index ? count : 0)
  ), 0);
  $('regionInfoTitle').textContent = region.nom;
  $('regionInfoText').textContent = total
    ? `En ${region.nom}, ${total.toLocaleString('fr-FR')} ${total === 1 ? 'personne sait' : 'personnes savent'} déjà repérer les signes chez les jeunes parents. Rejoignez-les.`
    : 'Personne ici pour l’instant. Soyez la première veilleuse de la région.';
  $('regionInfoCount').textContent = `${total.toLocaleString('fr-FR')} ${total === 1 ? 'veilleuse' : 'veilleuses'}${(DEMO || map.demonstration) ? ' · simulation' : ''}`;
  $('regionInfo').hidden = false;
}

function afficherInfosRegion(index) {
  map.regionInfoIndex = index;
  map.svg.querySelectorAll('.reg').forEach((path, i) => path.classList.toggle('selected', i === index));
  zoomSur(index);
  $('regionLabel').textContent = F.regions[index].nom; $('regionLabel').classList.add('on');
  majInfosRegion();
}

function effacerInfosRegion() {
  if (map.regionInfoIndex === null) return;
  map.regionInfoIndex = null;
  map.svg.querySelectorAll('.reg.selected').forEach((path) => path.classList.remove('selected'));
  dezoom();
  $('regionLabel').classList.remove('on');
  $('regionInfo').hidden = true;
}

document.addEventListener('click', (event) => {
  if (event.target instanceof Element && event.target.closest('.map .reg')) return;
  effacerInfosRegion();
});

function zoomSur(regionIndex) {
  const [x0, y0, x1, y1] = F.regions[regionIndex].box;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const sc = Math.min(3.6, F.w / ((x1 - x0) * 1.5), F.h / ((y1 - y0) * 1.5));
  map.zoom.style.transform = `translate(${(F.w / 2 - sc * cx).toFixed(1)}px, ${(F.h / 2 - sc * cy).toFixed(1)}px) scale(${sc.toFixed(3)})`;
  return sc;
}
function dezoom() { map.zoom.style.transform = 'translate(0px, 0px) scale(1)'; }

/* ---------- Mode nuit (la veilleuse) ---------- */
function setNuit(on) {
  document.body.classList.toggle('night', on);
  document.body.classList.toggle('day', !on);
  const b = $('lampBtn');
  b.setAttribute('aria-pressed', String(on));
  b.textContent = on ? 'Éteindre ✕' : 'Click me ↙';
  $('caption').textContent = on ? 'La veilleuse est allumée. La France brille.' : 'Allume la veilleuse pour faire briller la maison';
}
$('lampBtn').addEventListener('click', () => setNuit(!document.body.classList.contains('night')));
(() => { // petites étoiles du mode nuit
  const g = $('stars');
  for (const [x, y] of [[90, 60], [210, 30], [640, 50], [700, 150], [40, 190], [560, 24], [330, 40]])
    el('path', { d: `M${x} ${y - 7}L${x + 2} ${y - 2}L${x + 7} ${y}L${x + 2} ${y + 2}L${x} ${y + 7}L${x - 2} ${y + 2}L${x - 7} ${y}L${x - 2} ${y - 2}Z` }, g);
})();

/* ---------- Vidéo ---------- */
const video = $('realVideo');
function montrer(id, on) { $(id).hidden = !on; }
function finDeVideo() {
  montrer('playingOverlay', false); montrer('bar', false); montrer('playBtn', false);
  montrer('endScreen', true);
  setTimeout(() => $('cp').focus(), 50);
}
function formatTemps(s) { if (!isFinite(s)) return '–:–'; return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; }

if (CONFIG.videoSrc) {
  video.src = CONFIG.videoSrc;
  video.addEventListener('loadedmetadata', () => { $('duration').textContent = formatTemps(video.duration); });
  video.addEventListener('timeupdate', () => {
    $('barFill').style.width = `${(video.currentTime / video.duration) * 100}%`;
    $('timeLabel').textContent = formatTemps(video.currentTime);
  });
  video.addEventListener('ended', finDeVideo);
}

$('playBtn').addEventListener('click', async () => {
  montrer('playBtn', false);
  if (CONFIG.videoSrc) {
    $('screen').querySelector('.poster').hidden = true;
    video.hidden = false; video.controls = true; video.play();
    return;
  }
  // Démo : animation de 3 secondes
  montrer('playingOverlay', true);
  $('timeLabel').textContent = '▶';
  const fill = $('barFill');
  fill.style.transition = 'none'; fill.style.width = '0';
  requestAnimationFrame(() => { fill.style.transition = 'width 3s linear'; fill.style.width = '100%'; });
  await wait(3000);
  finDeVideo();
});

/* ---------- Formulaire et animation de la carte ---------- */
function erreur(msg, champ = 'cp') {
  // champ 'cp' : message sous le code postal ; 'email' ou 'consent' : message sous la case
  $('cpErr').textContent = champ === 'cp' ? msg : '';
  $('mailErr').textContent = champ === 'cp' ? '' : msg;
  $('cp').setAttribute('aria-invalid', msg && champ === 'cp' ? 'true' : 'false');
  $('email').setAttribute('aria-invalid', msg && champ === 'email' ? 'true' : 'false');
}
for (const id of ['cp', 'email', 'consent']) $(id).addEventListener('input', () => erreur(''));

function panneau(nom) {
  for (const p of ['panelLocked', 'panelLighting', 'panelDone']) montrer(p, p === nom);
}

let monPoint = null; // { dept, outreMer, x, y, region }

/** « Vous rejoignez les N personnes sensibilisées en … » (sans compter la personne elle-même). */
function messageBienvenue(region) {
  const nom = F.regions[region].nom;
  const autres = Object.entries(map.counts).reduce((n, [code, v]) => n + (F.deps[code]?.r === region ? v : 0), 0) - 1;
  return autres > 0
    ? `Vous rejoignez les ${autres.toLocaleString('fr-FR')} ${autres === 1 ? 'personne sensibilisée' : 'personnes sensibilisées'} en ${nom}.`
    : `Vous êtes la première veilleuse en ${nom} !`;
}

async function animerMonPoint() {
  const p = monPoint;
  map.svg.closest('.map-card').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
  map.dots.classList.remove('twinkle');
  if (p.outreMer) {
    await wait(600);
  } else {
    const reg = F.regions[p.region];
    panneau('panelLighting');
    $('lightingText').textContent = `Zoom sur ${reg.nom}…`;
    map.me.setAttribute('opacity', 0); map.meHalo.setAttribute('opacity', 0);
    map.me.classList.remove('pop'); map.meHalo.classList.remove('pulse');
    await wait(700);
    // 1. zoom sur la région, colorée en pêche
    const sc = zoomSur(p.region);
    map.hl.setAttribute('d', reg.d); map.hl.classList.add('on');
    $('regionLabel').textContent = reg.nom; $('regionLabel').classList.add('on');
    await wait(1500);
    // 2. le point apparaît avec un rebond puis pulse
    for (const c of [map.me, map.meHalo]) { c.setAttribute('cx', p.x); c.setAttribute('cy', p.y); c.setAttribute('r', (14 / sc).toFixed(2)); }
    map.me.setAttribute('opacity', 1); map.me.classList.add('pop');
    await wait(700);
    map.meHalo.setAttribute('opacity', 0.45); map.meHalo.classList.add('pulse');
    await wait(1500);
    // 3. retour à la vue d'ensemble : la France s'allume
    dezoom();
    map.hl.classList.remove('on'); $('regionLabel').classList.remove('on');
    for (const c of [map.me, map.meHalo]) c.setAttribute('r', 6);
  }
  map.dots.classList.add('twinkle');
  await wait(1400);
  // 4. confirmation
  $('doneText').textContent = p.outreMer
    ? 'Un nouveau point brille désormais en Outre-mer : il rejoint le compteur dédié.'
    : messageBienvenue(p.region);
  montrer('emailText', !!p.email);
  panneau('panelDone');
}

$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const cp = $('cp').value, email = $('email').value.trim();
  const res = departementDepuisCodePostal(cp);
  if (!res) {
    erreur(/^\d{5}$/.test(cp.trim()) ? 'Ce code postal n’est pas reconnu.' : 'Le code postal doit contenir 5 chiffres.');
    $('cp').focus(); return;
  }
  if (email && !$('email').checkValidity()) { erreur('L’adresse e-mail ne semble pas valide.', 'email'); $('email').focus(); return; }
  const consentement = $('consent').checked;
  if (email && !consentement) { erreur('Cochez la case pour recevoir nos actions, ou laissez l’e-mail vide.', 'consent'); $('consent').focus(); return; }
  const btn = $('submitBtn'); btn.disabled = true;
  const r = await api.allumer(cp.trim(), consentement ? email : '', consentement);
  btn.disabled = false;
  if (!r.ok) { erreur(r.erreur, /e-mail|case/.test(r.erreur) ? 'email' : 'cp'); return; }

  if (res.outreMer) {
    map.outreMer += 1;
    monPoint = { ...res, email: !!email };
  } else {
    const n = map.counts[res.dept] || 0;
    const [x, y] = pointDans(res.dept, n); // même place que celle qu'il aura au prochain chargement
    map.counts[res.dept] = n + 1;
    monPoint = { ...res, x, y, region: F.deps[res.dept].r, email: !!email };
  }
  if (!DEMO) try { localStorage.setItem(STORAGE_KEY, JSON.stringify(monPoint)); } catch (_) {}
  majCompteur();
  montrer('endScreen', false); montrer('afterScreen', true);
  await animerMonPoint();
  $('mapReplayBtn').hidden = false;
});

$('mapReplayBtn').addEventListener('click', async (event) => {
  const btn = event.currentTarget;
  if (!monPoint || btn.disabled) return;
  btn.disabled = true;
  try { await animerMonPoint(); }
  finally { btn.disabled = false; }
});

/* ---------- Partage ---------- */
// Messages tout prêts. L'adresse du site est ajoutée à la fin.
const PARTAGE = {
  invitation: 'Deux mois après une naissance, une mère sur six traverse une dépression du post-partum, et souvent personne autour ne le voit. '
    + 'En quelques minutes, on peut apprendre à repérer les signes. Je te partage Les Veilleuses : regarde la vidéo et rejoins le réseau →',
  veilleuse: 'Je viens de devenir veilleuse ! En quelques minutes, j’ai appris à repérer les signes de détresse chez les jeunes parents '
    + '(une mère sur six traverse une dépression du post-partum). Toi aussi, rejoins le réseau des Veilleuses →',
  sujetEmail: 'Les Veilleuses : apprendre à repérer les signes chez les jeunes parents',
};
function adresseDuSite() {
  // config.js peut fixer l'adresse officielle (shareUrl) ; sinon on prend celle de la page, sans #ancre ni ?paramètres
  return CONFIG.shareUrl || (location.origin + location.pathname);
}
function preparerPartage(bloc) {
  const url = adresseDuSite();
  const texte = PARTAGE[bloc.dataset.share] || PARTAGE.invitation;
  const message = `${texte} ${url}`;
  const e = encodeURIComponent;
  const options = bloc.querySelector('.share-buttons');
  options.id = `share-options-${bloc.dataset.share}`;
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'share-btn share-toggle';
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', 'm8.6 10.5 6.8-4m-6.8 7 6.8 4');
  icon.appendChild(path);
  for (const [cx, cy] of [[6, 12], [18, 5], [18, 19]]) {
    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circle.setAttribute('cx', cx);
    circle.setAttribute('cy', cy);
    circle.setAttribute('r', 2.5);
    icon.appendChild(circle);
  }
  toggle.append(icon, document.createTextNode('Partager'));
  toggle.setAttribute('aria-controls', options.id);
  toggle.setAttribute('aria-expanded', 'false');
  toggle.addEventListener('click', () => {
    options.hidden = !options.hidden;
    toggle.setAttribute('aria-expanded', String(!options.hidden));
    toggle.lastChild.textContent = options.hidden ? 'Partager' : 'Fermer';
  });
  options.hidden = true;
  bloc.insertBefore(toggle, options);
  const liens = {
    whatsapp: `https://wa.me/?text=${e(message)}`,
    sms: `sms:?&body=${e(message)}`,
    email: `mailto:?subject=${e(PARTAGE.sujetEmail)}&body=${e(message)}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${e(url)}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${e(url)}`,
  };
  const surMobile = matchMedia('(pointer: coarse)').matches;
  const retour = bloc.querySelector('.share-feedback');
  const instagram = document.createElement('a');
  instagram.className = 'share-btn';
  instagram.href = 'https://www.instagram.com/';
  instagram.target = '_blank';
  instagram.rel = 'noopener';
  instagram.setAttribute('aria-label', 'Copier le message puis ouvrir Instagram');
  instagram.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="18" cy="6" r="1"/></svg><span>Instagram</span>';
  instagram.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(message); retour.textContent = 'Message copié ! Collez-le dans Instagram.'; }
    catch (_) { retour.textContent = `Copiez ce message pour Instagram : ${message}`; }
  });
  const x = document.createElement('a');
  x.className = 'share-btn';
  x.href = `https://twitter.com/intent/tweet?text=${e(texte)}&url=${e(url)}`;
  x.target = '_blank';
  x.rel = 'noopener';
  x.setAttribute('aria-label', 'Partager sur X');
  x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3h4.8l11.2 18h-4.8L4 3Zm1.4 0L19 21m1-18L5 21"/></svg><span>X</span>';
  options.append(instagram, x);
  bloc.querySelectorAll('[data-share-via]').forEach((btn) => {
    const via = btn.dataset.shareVia;
    if (liens[via]) btn.href = liens[via];
    if (via === 'sms') btn.hidden = !surMobile; // le SMS n'a de sens que sur un téléphone
    if (via === 'natif') {
      btn.hidden = !(surMobile && navigator.share);
      btn.onclick = () => navigator.share({ title: 'Les Veilleuses', text: texte, url }).catch(() => {});
    }
    if (via === 'copier') {
      btn.onclick = async () => {
        try { await navigator.clipboard.writeText(message); retour.textContent = 'Message copié ! Collez-le où vous voulez (Instagram, Messenger…).'; }
        catch (_) { retour.textContent = `Copiez ce message : ${message}`; }
        setTimeout(() => { retour.textContent = ''; }, 6000);
      };
    }
  });
}
document.querySelectorAll('[data-share]').forEach(preparerPartage);

/* ---------- Démarrage ---------- */
$('year').textContent = new Date().getFullYear();
dessinerCarte();
// Le backend gratuit (Render) s'endort après 15 min sans visite : le premier chargement peut prendre une minute.
const reveil = DEMO ? null : setTimeout(() => {
  $('domLine').textContent = 'La carte se réveille, cela peut prendre jusqu’à une minute…';
}, 4000);
// Retour depuis Genially (bouton « J’ai terminé » de la dernière diapo → …/#fin)
if (location.hash === '#fin') { finDeVideo(); $('video').scrollIntoView(); }
api.stats().then((s) => {
  clearTimeout(reveil);
  map.demonstration = !!s.demonstration; // serveur lancé avec le profil démo
  map.counts = s.departements || {};
  map.outreMer = s.outreMer || 0;
  dessinerPoints(); majCompteur();
  // déjà veilleuse sur cet appareil ? On affiche son point directement
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch (_) {}
  if (saved && !DEMO) {
    monPoint = saved;
    $('mapReplayBtn').hidden = false;
    if (!saved.outreMer) for (const c of [map.me, map.meHalo]) { c.setAttribute('cx', saved.x); c.setAttribute('cy', saved.y); c.setAttribute('opacity', c === map.me ? 1 : 0.45); }
    map.meHalo.classList.add('pulse');
    $('doneText').textContent = saved.outreMer ? 'Votre point brille en Outre-mer.' : `Votre point brille en ${F.regions[saved.region].nom}.`;
    panneau('panelDone');
  }
}).catch(() => {
  clearTimeout(reveil);
  $('count').textContent = '–';
  $('domLine').textContent = 'La carte n’a pas pu être chargée.';
});
