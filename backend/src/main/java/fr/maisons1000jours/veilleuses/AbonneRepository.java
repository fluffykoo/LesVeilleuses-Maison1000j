package fr.maisons1000jours.veilleuses;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface AbonneRepository extends JpaRepository<Abonne, Long> {

    boolean existsByEmailIgnoreCase(String email);

    List<Abonne> findAllByOrderByCreeLeDesc();

    /** Nouveaux abonnés par jour : [jour, nombre]. */
    @Query(value = "select cast(cree_le as date) as jour, count(*) as n from abonne "
            + "group by cast(cree_le as date) order by jour", nativeQuery = true)
    List<Object[]> compterParJour();
}
