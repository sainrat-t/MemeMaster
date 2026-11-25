FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

COPY pyproject.toml /app/pyproject.toml
COPY src /app/src
COPY data /app/data

RUN pip install --upgrade pip && pip install -e ".[dev]"

RUN mkdir -p /app/output

CMD ["python", "-m", "mememasters_pipeline.cli", "worker"]
