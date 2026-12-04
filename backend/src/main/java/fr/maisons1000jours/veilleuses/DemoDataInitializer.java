package fr.maisons1000jours.veilleuses;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;

/** Données de démonstration isolées à la base H2 en mémoire du profil demo. */
@Component
@Profile("demo")
class DemoDataInitializer implements ApplicationRunner {

    private static final ZoneId PARIS = ZoneId.of("Europe/Paris");
    private static final List<String> DEPARTEMENTS = departements();
    private static final List<String> OUTRE_MER =
            List.of("971", "972", "973", "974", "975", "976", "977", "978", "984", "986", "987", "988");

    private final PointRepository points;
    private final AbonneRepository abonnes;

    DemoDataInitializer(PointRepository points, AbonneRepository abonnes) {
        this.points = points;
        this.abonnes = abonnes;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (points.count() > 0 || abonnes.count() > 0) return;

        var dates = new RandomSequence(73);
        LocalDate today = LocalDate.now(PARIS);
        List<Point> samples = new ArrayList<>();

        // Keep this order and RNG in sync with the public map's demo stats (frontend/app.js).
        var counts = new RandomSequence(42);
        for (String department : DEPARTEMENTS) {
            int total = (int) (counts.next() * (department.equals("75") ? 14 : 5));
            for (int i = 0; i < total; i++) {
                samples.add(new Point(department, atNoon(today.minusDays((int) (dates.next() * 30)))));
            }
        }
        for (int i = 0; i < 9; i++) {
            String department = OUTRE_MER.get(i % OUTRE_MER.size());
            samples.add(new Point(department, atNoon(today.minusDays((int) (dates.next() * 30)))));
        }
        points.saveAll(samples);

        List<Abonne> sampleSubscribers = new ArrayList<>();
        for (int i = 1; i <= 12; i++) {
            String email = "veilleuse.demo.%02d@example.test".formatted(i);
            sampleSubscribers.add(new Abonne(email, atNoon(today.minusDays((int) (dates.next() * 30)))));
        }
        abonnes.saveAll(sampleSubscribers);
    }

    private static java.time.Instant atNoon(LocalDate date) {
        return date.atTime(12, 0).atZone(PARIS).toInstant();
    }

    private static List<String> departements() {
        List<String> result = new ArrayList<>(96);
        for (int i = 10; i <= 19; i++) result.add(Integer.toString(i));
        for (int i = 21; i <= 95; i++) result.add(Integer.toString(i));
        for (int i = 1; i <= 9; i++) result.add("0" + i);
        result.add("2A");
        result.add("2B");
        return List.copyOf(result);
    }

    private static final class RandomSequence {
        private int seed;

        RandomSequence(int seed) {
            this.seed = seed;
        }

        double next() {
            seed += 0x6D2B79F5;
            int t = seed;
            t = (t ^ (t >>> 15)) * (1 | t);
            t = (t + ((t ^ (t >>> 7)) * (61 | t))) ^ t;
            return Integer.toUnsignedLong(t ^ (t >>> 14)) / 4294967296.0;
        }
    }
}
