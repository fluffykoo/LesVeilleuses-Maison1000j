package fr.maisons1000jours.veilleuses;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.ViewControllerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/** Autorise le site (WordPress de l'asso ou site dédié) à appeler l'API depuis le navigateur. */
@Configuration
@EnableScheduling
public class WebConfig implements WebMvcConfigurer {

    private final String[] origines;

    public WebConfig(@Value("${veilleuses.cors.origines}") String[] origines) {
        this.origines = origines;
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        // Seule l'API publique est ouverte aux autres sites ; /api/admin reste réservé au tableau de bord.
        registry.addMapping("/api/points").allowedOrigins(origines).allowedMethods("GET", "POST");
    }

    /** /admin ouvre le tableau de bord, /connexion la page de connexion, /aller-plus-loin/ la page « Aller plus loin ». */
    @Override
    public void addViewControllers(ViewControllerRegistry registry) {
        registry.addRedirectViewController("/admin", "/admin/");
        registry.addViewController("/admin/").setViewName("forward:/admin/index.html");
        registry.addViewController("/connexion").setViewName("forward:/connexion.html");
        // Page « Aller plus loin » : Spring Boot ne sert pas tout seul l'index.html d'un sous-dossier
        registry.addRedirectViewController("/aller-plus-loin", "/aller-plus-loin/");
        registry.addViewController("/aller-plus-loin/").setViewName("forward:/aller-plus-loin/index.html");
    }
}
