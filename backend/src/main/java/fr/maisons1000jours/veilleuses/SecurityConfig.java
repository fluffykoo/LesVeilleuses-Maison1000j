package fr.maisons1000jours.veilleuses;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.www.BasicAuthenticationFilter;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/**
 * Le site public et l'API publique restent ouverts.
 * Le tableau de bord (/admin) et ses données (/api/admin) demandent un identifiant et un mot de passe.
 */
@Configuration
public class SecurityConfig {

    @Bean
    SecurityFilterChain filtres(HttpSecurity http) throws Exception {
        http
            .authorizeHttpRequests(acces -> acces
                .requestMatchers("/admin", "/admin/**", "/api/admin/**").hasRole("ADMIN")
                .anyRequest().permitAll())
            // Page de connexion de l'association (static/connexion.html) ; le formulaire est envoyé à POST /login
            .formLogin(login -> login
                .loginPage("/connexion")
                .loginProcessingUrl("/login")
                .defaultSuccessUrl("/admin/", true)
                .failureUrl("/connexion?erreur")
                .permitAll())
            .logout(logout -> logout.logoutSuccessUrl("/connexion?deconnecte"))
            .cors(Customizer.withDefaults())
            // Protection CSRF : le jeton est déposé dans un cookie que le tableau de bord renvoie en en-tête.
            // Le formulaire public du site (POST /api/points) n'utilise pas de session, il en est exempté.
            .csrf(csrf -> csrf
                .csrfTokenRepository(CookieCsrfTokenRepository.withHttpOnlyFalse())
                .csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler())
                .ignoringRequestMatchers("/api/points"))
            .addFilterAfter(new CsrfCookieFilter(), BasicAuthenticationFilter.class);
        return http.build();
    }

    @Bean
    PasswordEncoder encodeur() {
        return PasswordEncoderFactories.createDelegatingPasswordEncoder();
    }

    /** Un seul compte, défini dans application.properties (ou par variables d'environnement). */
    @Bean
    UserDetailsService comptes(@Value("${veilleuses.admin.utilisateur}") String utilisateur,
                               @Value("${veilleuses.admin.mot-de-passe}") String motDePasse,
                               PasswordEncoder encodeur) {
        return new InMemoryUserDetailsManager(User.withUsername(utilisateur)
                .password(encodeur.encode(motDePasse))
                .roles("ADMIN")
                .build());
    }

    /** Force l'écriture du cookie XSRF-TOKEN à chaque réponse, pour que le tableau de bord puisse le lire. */
    static final class CsrfCookieFilter extends OncePerRequestFilter {
        @Override
        protected void doFilterInternal(HttpServletRequest requete, HttpServletResponse reponse, FilterChain suite)
                throws ServletException, IOException {
            CsrfToken jeton = (CsrfToken) requete.getAttribute(CsrfToken.class.getName());
            if (jeton != null) jeton.getToken();
            suite.doFilter(requete, reponse);
        }
    }
}
