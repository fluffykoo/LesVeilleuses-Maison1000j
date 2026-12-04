# Les Veilleuses : une seule image qui contient le site, l'API, le tableau de bord et la page de connexion.
# Construite à partir de la racine du dépôt (elle a besoin des dossiers backend/ et frontend/).

# 1. Compilation avec Maven (le site du dossier frontend/ est copié dans l'application pendant la compilation)
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY backend/pom.xml backend/pom.xml
RUN mvn -B -q -f backend/pom.xml dependency:go-offline
COPY backend/src backend/src
COPY frontend frontend
RUN mvn -B -q -f backend/pom.xml package -DskipTests

# 2. Image finale, plus légère : seulement Java et le .jar
FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /app/backend/target/veilleuses-api-*.jar app.jar
# Mémoire adaptée à une petite instance (512 Mo) et dates à l'heure de Paris
ENV JAVA_OPTS="-XX:MaxRAMPercentage=75 -XX:+UseSerialGC -Xss512k -Duser.timezone=Europe/Paris"
ENV SPRING_PROFILES_ACTIVE=prod
EXPOSE 8080
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar app.jar"]
