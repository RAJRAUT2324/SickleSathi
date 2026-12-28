FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /app
COPY backend/pom.xml ./backend/pom.xml
COPY backend/src ./backend/src
COPY docs/rules.json ./docs/rules.json
WORKDIR /app/backend
RUN mvn -q -DskipTests package

FROM eclipse-temurin:17-jre
WORKDIR /app
COPY --from=build /app/backend/target/sicklesathi-backend-1.0.0.jar app.jar
COPY docs/rules.json /app/docs/rules.json
EXPOSE 8080
ENV RULES_PATH=/app/docs/rules.json
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
