package fr.maisons1000jours.veilleuses;

import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;

/** Données du tableau de bord. Accès réservé au compte administrateur (voir SecurityConfig). */
@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private static final DateTimeFormatter DATE_HEURE =
            DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm").withZone(ZoneId.of("Europe/Paris"));

    private final PointRepository points;
    private final AbonneRepository abonnes;

    public AdminController(PointRepository points, AbonneRepository abonnes) {
        this.points = points;
        this.abonnes = abonnes;
    }

    public record PointsDuJour(String jour, String departement, long n) {}
    public record AbonnesDuJour(String jour, long n) {}
    public record Statistiques(List<PointsDuJour> points, List<AbonnesDuJour> abonnes) {}
    public record AbonneVue(long id, String email, String date, String versionConsentement) {}

    /** Tout ce qu'il faut pour les chiffres et les graphiques ; les calculs par période se font dans la page. */
    @GetMapping("/stats")
    public Statistiques statistiques() {
        var parJour = points.compterParJourEtDepartement().stream()
                .map(l -> new PointsDuJour(l[0].toString(), (String) l[1], ((Number) l[2]).longValue()))
                .toList();
        var inscrits = abonnes.compterParJour().stream()
                .map(l -> new AbonnesDuJour(l[0].toString(), ((Number) l[1]).longValue()))
                .toList();
        return new Statistiques(parJour, inscrits);
    }

    @GetMapping("/abonnes")
    public List<AbonneVue> listeAbonnes() {
        return abonnes.findAllByOrderByCreeLeDesc().stream()
                .map(a -> new AbonneVue(a.getId(), a.getEmail(), DATE_HEURE.format(a.getCreeLe()), a.getVersionConsentement()))
                .toList();
    }

    /** Droit à l'effacement : supprime définitivement une adresse. */
    @DeleteMapping("/abonnes/{id}")
    public ResponseEntity<Void> supprimer(@PathVariable long id) {
        if (!abonnes.existsById(id)) return ResponseEntity.notFound().build();
        abonnes.deleteById(id);
        return ResponseEntity.noContent().build();
    }

    /** Liste des e-mails, prête à importer dans un outil d'envoi (Brevo, Mailchimp…). */
    @GetMapping("/export/abonnes.csv")
    public ResponseEntity<byte[]> exportAbonnes() {
        var csv = new StringBuilder("email;date_consentement;version_consentement\n");
        for (Abonne a : abonnes.findAllByOrderByCreeLeDesc()) {
            csv.append(a.getEmail()).append(';').append(DATE_HEURE.format(a.getCreeLe())).append(';')
               .append(a.getVersionConsentement() == null ? "" : a.getVersionConsentement()).append('\n');
        }
        return fichierCsv(csv, "abonnes-veilleuses.csv");
    }

    /** Nombre de points par jour et par département. */
    @GetMapping("/export/points.csv")
    public ResponseEntity<byte[]> exportPoints() {
        var csv = new StringBuilder("jour;departement;points\n");
        for (Object[] l : points.compterParJourEtDepartement()) {
            csv.append(l[0]).append(';').append(l[1]).append(';').append(((Number) l[2]).longValue()).append('\n');
        }
        return fichierCsv(csv, "points-veilleuses.csv");
    }

    private static ResponseEntity<byte[]> fichierCsv(StringBuilder csv, String nom) {
        // Le BOM UTF-8 au début permet à Excel d'afficher correctement les accents.
        byte[] contenu = ("﻿" + csv).getBytes(StandardCharsets.UTF_8);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + nom + "\"")
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .body(contenu);
    }

    /** Petit utilitaire pour la page : savoir qui est connecté. */
    @GetMapping("/moi")
    public Map<String, String> moi(java.security.Principal principal) {
        return Map.of("utilisateur", principal.getName());
    }
}
