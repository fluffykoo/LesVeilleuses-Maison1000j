package fr.maisons1000jours.veilleuses;

import jakarta.persistence.*;
import java.time.Instant;

/**
 * Personne qui a accepté de recevoir les communications de l'association.
 * Volontairement sans lien avec les points : on ne peut pas savoir qui a allumé quel point.
 */
@Entity
@Table(name = "abonne", uniqueConstraints = @UniqueConstraint(name = "uk_abonne_email", columnNames = "email"))
public class Abonne {

    /** Version du texte de consentement affiché au moment de l'inscription (preuve RGPD). */
    public static final String VERSION_CONSENTEMENT = "2026-11-v1";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 254)
    private String email;

    /** Date du consentement. */
    @Column(nullable = false)
    private Instant creeLe = Instant.now();

    @Column(length = 20)
    private String versionConsentement = VERSION_CONSENTEMENT;

    protected Abonne() {}

    public Abonne(String email) {
        this.email = email;
    }

    Abonne(String email, Instant creeLe) {
        this.email = email;
        this.creeLe = creeLe;
    }

    public Long getId() { return id; }
    public String getEmail() { return email; }
    public Instant getCreeLe() { return creeLe; }
    public String getVersionConsentement() { return versionConsentement; }
}
