COMPOSE = docker compose -f infra/docker-compose.yml

.PHONY: up down logs restart migrate seed-demo test test-backend test-pipeline benchmark calibrate harvest-demo maintain-demo backup

up:
	$(COMPOSE) up -d --build

down:
	$(COMPOSE) down

logs:
	$(COMPOSE) logs -f

restart:
	$(COMPOSE) restart backend pipeline

migrate:
	docker exec mememasters-backend alembic upgrade head

seed-demo:
	docker exec mememasters-backend python -m app.db.seed --demo

test: test-backend test-pipeline

test-backend:
	docker exec mememasters-backend pytest -v

test-pipeline:
	docker exec mememasters-pipeline pytest -v

benchmark:
	docker exec mememasters-pipeline python -m mememasters_pipeline.cli benchmark --run-all

benchmark-offline:
	docker exec mememasters-pipeline python -m mememasters_pipeline.cli benchmark --offline --run-all

sync-channels:
	docker exec mememasters-pipeline python -m mememasters_pipeline.cli sync-seed-channels

harvest-demo:
	docker exec mememasters-pipeline python -m mememasters_pipeline.cli harvest --offline --max-channels 16 --videos-per-channel 8 --auto-activate

calibrate:
	docker exec mememasters-pipeline python -m mememasters_pipeline.cli calibrate

maintain-demo:
	docker exec mememasters-pipeline python -m mememasters_pipeline.cli maintain --offline

backup:
	docker exec mememasters-postgres sh /scripts/backup_postgres.sh
