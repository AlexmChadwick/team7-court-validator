# po-map: public resource map API (GeoJSON, moderated submissions, OSM tile cache proxy).
# Stdlib Python only. No credential is baked in. The admin token is mounted at run time.
FROM python:3.13-slim@sha256:e48f59cdba69a3cbd9ed2cf0f348d90d45a8d350d98134cf1070bc106ee9ed90
RUN useradd -u 10002 -M -d /tmp/home -s /usr/sbin/nologin pomap && mkdir /data && chown 10002:10002 /data
COPY server.py seed.json /app/
RUN chmod 0444 /app/seed.json && chmod 0555 /app/server.py
USER 10002:10002
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
EXPOSE 8080
VOLUME /data
CMD ["python3", "/app/server.py"]
