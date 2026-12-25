FROM python:3.12-slim

WORKDIR /app

# Dépendances système de compilation et du driver PostgreSQL.
RUN apt-get update && apt-get install -y \
    build-essential libpq-dev \
    && rm -rf /var/lib/apt/lists/*

COPY requirements/ requirements/
RUN pip install --no-cache-dir -r requirements/prod.txt

COPY . .

EXPOSE 8000

# Render fournit PORT (10000 par défaut). Gunicorn doit écouter sur ce port
# et sur toutes les interfaces pour que le web service soit détecté.
CMD ["/bin/sh", "-c", "exec gunicorn config.wsgi:application --bind 0.0.0.0:${PORT:-10000}"]
