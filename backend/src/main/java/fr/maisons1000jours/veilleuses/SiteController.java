package fr.maisons1000jours.veilleuses;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/** Informations publiques sur le site, utilisées par la page de connexion. */
@RestController
public class SiteController {

    private final String urlDuSite;

    public SiteController(@Value("${veilleuses.site-url}") String urlDuSite) {
        this.urlDuSite = urlDuSite;
    }

    @GetMapping("/api/site")
    public Map<String, String> site() {
        return Map.of("url", urlDuSite);
    }
}
