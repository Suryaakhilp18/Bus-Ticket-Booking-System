FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends openjdk-17-jdk-headless libhsqldb-java libpostgresql-jdbc-java ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY bus/ bus/
COPY schema.sql server.js ./
RUN javac -encoding UTF-8 -d out bus/*.java && java -cp 'out:/usr/share/java/hsqldb.jar' bus.Main test
COPY web/ web/
ENV BUSGO_CLOUD=1 PORT=80 TZ=Asia/Kolkata
EXPOSE 80
CMD ["node","server.js","/usr/share/java/hsqldb.jar:/usr/share/java/postgresql.jar"]
