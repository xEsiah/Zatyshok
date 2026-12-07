# Zatyshok — deux composes (dev / prod), une seule liste de cibles.
#   make up      → dev : stack + frontend Electron au premier plan
#   make serve   → stack seule (dev par défaut ; prod via COMPOSE_FILE)
#   make web     → frontend dans le navigateur (HMR pur, sans Electron)
#
# Prod : make pull serve COMPOSE_FILE=docker-compose.prod.yml

COMPOSE_FILE ?= docker-compose.yml
COMPOSE = docker compose -f $(COMPOSE_FILE)

export USER_ID  := $(shell id -u)
export GROUP_ID := $(shell id -g)

ifneq (,$(wildcard ./.env))
    DB_USER     := $(shell grep -E '^DB_USER=' .env | cut -d= -f2)
    DB_PASSWORD := $(shell grep -E '^DB_PASSWORD=' .env | cut -d= -f2)
    DB_NAME     := $(shell grep -E '^DB_NAME=' .env | cut -d= -f2)
endif

.PHONY: help up serve web frontend-deps down logs restart backend build pull \
        migrate seed reset-db db-shell test typecheck lint check clean ps release

help:
	@echo "Zatyshok — planner / mood tracker / budget (Electron + API + MariaDB)"
	@echo ""
	@echo "  make up        Stack dev + frontend Electron (foreground)"
	@echo "  make serve     Stack seule (COMPOSE_FILE=docker-compose.prod.yml pour la prod)"
	@echo "  make web       Frontend dans le navigateur (sans Electron)"
	@echo "  make down / logs / restart / ps"
	@echo "  make backend   Rebuild de l'API          make build   Construire l'image"
	@echo "  make pull      Pull l'image GHCR (prod)"
	@echo ""
	@echo "  make migrate   Migrations SQL            make seed    Schéma + données"
	@echo "  make reset-db  ⚠ Réinitialise la base dev  make db-shell"
	@echo ""
	@echo "  make check     typecheck + lint + tests (CI)   make test   Tests seuls"
	@echo "  make release   Déclencher deploy.yml"

frontend-deps:
	@if [ ! -d frontend/node_modules ]; then \
		echo "→ Installation des dépendances frontend"; \
		cd frontend && npm install; \
	fi
	@if [ ! -f frontend/node_modules/electron/path.txt ]; then \
		echo "→ Téléchargement du binaire Electron"; \
		cd frontend && node node_modules/electron/install.js; \
	fi

up: frontend-deps
	$(COMPOSE) up -d --build
	cd frontend && npm run dev

serve:
	@if [ "$(COMPOSE_FILE)" = "docker-compose.prod.yml" ]; then \
		docker network inspect zatyshok-prod_app-network >/dev/null 2>&1 || \
		docker network create zatyshok-prod_app-network; \
	fi
	$(COMPOSE) up -d

web: frontend-deps
	cd frontend && npm run dev:web

down:
	$(COMPOSE) down

build:
	$(COMPOSE) build

pull:
	$(COMPOSE) pull backend

logs:
	$(COMPOSE) logs -f

restart:
	$(COMPOSE) restart

backend:
	$(COMPOSE) up -d --build backend

migrate:
	@for f in migrations/*.sql; do \
		echo "Applying $$f"; \
		$(COMPOSE) exec -T db mariadb -u $(DB_USER) -p$(DB_PASSWORD) $(DB_NAME) < $$f || exit 1; \
	done

seed:
	$(COMPOSE) exec -T db mariadb -u $(DB_USER) -p$(DB_PASSWORD) $(DB_NAME) < init.sql
	(echo "SET FOREIGN_KEY_CHECKS=0;" && cat datas.sql && echo "SET FOREIGN_KEY_CHECKS=1;") | $(COMPOSE) exec -T db mariadb -u $(DB_USER) -p$(DB_PASSWORD) $(DB_NAME)

reset-db:
	$(COMPOSE) down
	sudo rm -rf ./zatyshok-db-data
	$(COMPOSE) up -d
	@echo "Initialisation de MariaDB (15s)..."
	@sleep 15
	$(MAKE) seed

db-shell:
	$(COMPOSE) exec db mariadb -u root -p

test:
	cd backend && npm test
	cd frontend && npm test

typecheck:
	cd backend && npm run build
	cd frontend && npm run typecheck

lint:
	cd frontend && npm run lint

check: typecheck lint test

clean:
	$(COMPOSE) down --remove-orphans

ps:
	$(COMPOSE) ps

release:
	gh workflow run deploy.yml
