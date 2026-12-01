package fr.maisons1000jours.veilleuses;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface PointRepository extends JpaRepository<Point, Long> {

    interface CompteParDepartement {
        String getDepartement();
        long getTotal();
    }

    @Query("select p.departement as departement, count(p) as total from Point p group by p.departement")
    List<CompteParDepartement> compterParDepartement();

    /** Points par jour et par département : [jour, departement, nombre]. Sert au tableau de bord. */
    @Query(value = "select cast(cree_le as date) as jour, departement, count(*) as n from point "
            + "group by cast(cree_le as date), departement order by jour", nativeQuery = true)
    List<Object[]> compterParJourEtDepartement();
}
