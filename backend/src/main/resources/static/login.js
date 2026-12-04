const cookie = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);
if (cookie) {
  document.getElementById('csrf').value = decodeURIComponent(cookie[1]);
}

const params = new URLSearchParams(location.search);
const notice = document.getElementById('notice');
if (params.has('erreur') || params.has('error')) {
  notice.textContent = 'Identifiant ou mot de passe incorrect. Veuillez réessayer.';
  notice.hidden = false;
} else if (params.has('deconnecte') || params.has('logout')) {
  notice.textContent = 'Vous êtes déconnecté·e.';
  notice.classList.add('success');
  notice.hidden = false;
}
