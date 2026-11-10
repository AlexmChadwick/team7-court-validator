# po-review: clarity-review API that wraps Claude Code in headless mode.
# The Claude Code CLI is downloaded at build time (pinned version, SHA-256 checked).
# No credential is baked into the image. It is passed at run time (see README.md).
FROM python:3.13-slim@sha256:e48f59cdba69a3cbd9ed2cf0f348d90d45a8d350d98134cf1070bc106ee9ed90 AS fetch
ARG CLAUDE_VERSION=2.1.307
ARG TARGETARCH=amd64
COPY fetch_claude.py /fetch_claude.py
RUN python3 /fetch_claude.py "$CLAUDE_VERSION" "$TARGETARCH" /claude && chmod 0555 /claude

FROM python:3.13-slim@sha256:e48f59cdba69a3cbd9ed2cf0f348d90d45a8d350d98134cf1070bc106ee9ed90
RUN useradd -u 10001 -M -d /tmp/home -s /usr/sbin/nologin review
COPY --from=fetch /claude /usr/local/bin/claude
COPY server.py chat.py /app/
RUN chmod 0555 /usr/local/bin/claude /app/server.py /app/chat.py
USER 10001:10001
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
EXPOSE 8080
CMD ["python3", "/app/server.py"]
