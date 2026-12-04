// Réglages du site Les Veilleuses
(() => {
  // Le site est normalement servi par le backend Java : l'API est alors à la même adresse ('').
  // Exception : en développement, si le site est lancé à part avec python sur le port 5500,
  // il appelle le backend local sur le port 8080.
  const servieParPython = location.port === '5500';

  window.VEILLEUSES = {
    // Adresse du backend. '' = même adresse que le site. null = mode démo sans serveur (points inventés, rien n'est enregistré)
    apiUrl: servieParPython ? 'http://localhost:8080' : '',

    // Fichier de la vidéo de formation (mp4 ou webm), par ex. "video/formation.mp4"
    // Vide = animation de démonstration de 3 secondes
    videoSrc: 'medias/videodesensibilisation2.mp4',

    // Adresse officielle du site, mise dans les messages de partage (WhatsApp, e-mail…).
    // Vide = l'adresse de la page ouverte.
    shareUrl: '',
  };
})();
