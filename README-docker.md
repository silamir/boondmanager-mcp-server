# BoondManager MCP Server – Docker Image

[![Docker Hub](https://img.shields.io/docker/v/fauguste/boondmanager-mcp-server?label=Docker%20Hub&logo=docker&color=2496ED)](https://hub.docker.com/r/fauguste/boondmanager-mcp-server)
[![GHCR](https://img.shields.io/badge/GHCR-silamir%2Fboondmanager--mcp--server-181717?logo=github)](https://github.com/silamir/boondmanager-mcp-server/pkgs/container/boondmanager-mcp-server)
[![CI](https://github.com/silamir/boondmanager-mcp-server/actions/workflows/ci.yml/badge.svg)](https://github.com/silamir/boondmanager-mcp-server/actions/workflows/ci.yml)
[![License: Apache 2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](https://opensource.org/licenses/Apache-2.0)

Serveur MCP (Model Context Protocol) pour l'API BoondManager en mode HTTP transport. Conçu pour les déploiements distants, gateways MCP et orchestrateurs multi-utilisateurs (LobeChat, Khoj, custom gateways).

**158 outils, 6 prompts, 20 ressources** exposés via une API HTTP/SSE. Documentation complète sur [GitHub](https://github.com/silamir/boondmanager-mcp-server).

## Image de base

L'image est construite sur **`node:<LTS actif>-alpine`**, épinglée par digest multi-arch (Dependabot rafraîchit le digest chaque semaine). Politique : la ligne Node en **Active LTS** au moment de la release — jamais la ligne « current ». Node 24 est LTS depuis octobre 2025 ; Node 26 ne le devient qu'en octobre 2026, date à laquelle le `Dockerfile` passera à `node:26-alpine`. Le serveur lui-même exige Node ≥ 22 (`engines`), donc l'image de prod tourne toujours sur une version que la CI teste (matrice 22 / 24 / 26).

## Images disponibles

Deux registres, même image multi-architecture (`linux/amd64` + `linux/arm64`) :

- **Docker Hub** : `docker.io/fauguste/boondmanager-mcp-server`
- **GHCR** : `ghcr.io/silamir/boondmanager-mcp-server`

**Tags** :
- `:2.0.0` (recommandé en production – version pinned)
- `:2.0` (dernier patch de la minor)
- `:2` (dernier minor de la major)
- `:latest` (edge – demos uniquement)

Les **prereleases** (`2.1.0-alpha`) publient uniquement le tag exact (`:2.1.0-alpha`), jamais `:latest` / `:2`.

## Usage rapide

### Pull & run

```bash
docker pull fauguste/boondmanager-mcp-server:2.0.0
docker run -d \
  --name boondmanager-mcp \
  -p 3000:3000 \
  -e MCP_TRANSPORT=http \
  fauguste/boondmanager-mcp-server:2.0.0
```

Le serveur écoute sur `http://0.0.0.0:3000/mcp` (0.0.0.0 par défaut dans l'image Docker).

### Docker Compose

```yaml
services:
  boondmanager-mcp:
    image: fauguste/boondmanager-mcp-server:2.0.0
    container_name: boondmanager-mcp
    ports:
      - "3000:3000"
    environment:
      MCP_TRANSPORT: http
      # Port/path (optionnels, defaults = 3000 / /mcp)
      MCP_HTTP_PORT: 3000
      MCP_HTTP_PATH: /mcp
      # Public URL (requis derrière un reverse proxy)
      MCP_HTTP_PUBLIC_URL: https://mcp.example.com/mcp
      # Stateful sessions (optionnel, default = false)
      MCP_HTTP_STATEFUL: "false"
      # Logging
      LOG_LEVEL: info
      LOG_FORMAT: json
      # BoondManager API base (optionnel si non-standard)
      BOOND_BASE_URL: https://ui.boondmanager.com/api
    restart: unless-stopped
```

## Authentication : OAuth2 Protected Resource

L'image Docker fonctionne en mode **HTTP transport** uniquement. L'authentification se fait via **OAuth2** :

1. Le **client MCP** (Claude Desktop, LobeChat, gateway, …) obtient un `access_token` auprès de BoondManager via le flow Authorization Code.
2. Chaque requête MCP transporte `Authorization: Bearer <access_token>`.
3. Le serveur **ne stocke aucun secret** : il forward le token tel quel vers l'API BoondManager.
4. Le client gère le refresh — le serveur n'est jamais impliqué.

**Discovery** : RFC 9728 protected-resource metadata publié à `/.well-known/oauth-protected-resource` + `/.well-known/oauth-protected-resource/mcp`. Les clients compatibles MCP l'utilisent pour auto-découvrir l'authorization server (BoondManager).

### Variables d'environnement – Auth

| Var | Défaut | Description |
|-----|--------|-------------|
| `MCP_HTTP_PUBLIC_URL` | `http://<host>:<port><path>` | URL publique advertised dans le discovery metadata. **Obligatoire** derrière un reverse proxy. |
| `BOOND_OAUTH_AUTHORIZATION_SERVER` | `https://ui.boondmanager.com` | Issuer URL de BoondManager, advertised dans `authorization_servers`. |
| `BOOND_OAUTH_SCOPES` | (vide) | Scopes space/comma-separated advertised dans `scopes_supported`. Vide = négociation directe client-Boond. |
| `BOOND_HTTP_STATIC_AUTH` | `false` | `true` : credentials d'environnement (`BOOND_USER_TOKEN`+`BOOND_CLIENT_TOKEN`+`BOOND_CLIENT_KEY` ou `BOOND_API_TOKEN`) pour toutes les requêtes, sans Bearer OAuth. **Plus aucune authentification client** : l'image bind `0.0.0.0`, donc `MCP_HTTP_API_KEY` est obligatoire (le conteneur refuse de démarrer sans). |
| `MCP_HTTP_API_KEY` | (vide) | Static auth : secret que le client envoie en `Authorization: Bearer <clé>` ou `X-Api-Key: <clé>`. Absent/faux → `401`. |
| `MCP_HTTP_INSECURE_STATIC_AUTH` | `false` | `1` pour démarrer en static auth sans clé hors loopback (réseau privé = frontière). Explicitement nommé « insecure ». |

Documentation complète : [`docs/oauth.md`](https://github.com/silamir/boondmanager-mcp-server/blob/main/docs/oauth.md) sur GitHub.

## Variables d'environnement – Transport HTTP

| Var | Défaut | Description |
|-----|--------|-------------|
| `MCP_TRANSPORT` | `stdio` | **Obligatoire** : mettre `http` pour activer le transport HTTP |
| `MCP_HTTP_HOST` | `127.0.0.1` (Node), `0.0.0.0` (Docker) | Interface d'écoute. L'image Docker override à `0.0.0.0` pour bind all interfaces. |
| `MCP_HTTP_PORT` | `3000` | Port TCP |
| `MCP_HTTP_PATH` | `/mcp` | Endpoint path |
| `MCP_HTTP_STATEFUL` | `false` | `true` pour activer les sessions `Mcp-Session-Id` |
| `MCP_HTTP_JSON_RESPONSE` | `false` | `true` pour retourner JSON au lieu de streams SSE |
| `MCP_HTTP_SESSION_TTL_MS` | `1800000` (30 min) | Stateful only : idle window avant fermeture session |
| `MCP_HTTP_SESSION_SWEEP_INTERVAL_MS` | `300000` (5 min) | Stateful only : fréquence du sweep des sessions idle |
| `MCP_HTTP_ALLOWED_HOSTS` | `localhost,127.0.0.1,[::1]` (loopback) ou disabled (other) | Comma-separated allowlist de `Host` header hostnames (protection DNS rebinding CVE-2025-66414). `*` = opt-out explicite (reverse proxy only). |
| `MCP_HTTP_ALLOWED_ORIGINS` | toute origine loopback + `MCP_HTTP_PUBLIC_URL` (loopback) ou disabled (other) | Comma-separated allowlist de valeurs `Origin` (scheme + host + port) ; `Origin` hors liste → `403` (exigence spec MCP 2025-11-25). Requête **sans** `Origin` toujours acceptée (curl, gateways) ; `/healthz` et `/.well-known/oauth-protected-resource` exemptés. `*` = opt-out explicite (une valeur vide n'en est pas une). Dans l'image Docker (`MCP_HTTP_HOST=0.0.0.0`), la validation est désactivée par défaut : la définir explicitement si le serveur est appelé depuis un navigateur. |
| `MCP_HTTP_VALIDATE_TOKEN` | `false` | Mode OAuth : valide chaque Bearer auprès de BoondManager avant dispatch (cache par token, `MCP_HTTP_TOKEN_VALIDATION_TTL_MS` = 60 s) ; token expiré/révoqué → `401` + `error="invalid_token"`, que les clients conformes transforment en nouvelle autorisation. |

## Variables d'environnement – BoondManager API

| Var | Défaut | Description |
|-----|--------|-------------|
| `BOOND_BASE_URL` | `https://ui.boondmanager.com/api` | Base URL de l'API BoondManager |
| `BOOND_HTTP_TIMEOUT_MS` | `30000` | Timeout par requête (ms) |
| `BOOND_HTTP_MAX_RETRIES` | `2` | Nombre de tentatives supplémentaires après échec. `0` = désactiver retries. |
| `BOOND_HTTP_RETRY_BASE_MS` | `200` | Backoff exponentiel avec full-jitter : base (ms) |
| `BOOND_HTTP_RETRY_MAX_MS` | `5000` | Backoff max (ms) |
| `BOOND_HTTP_RATE_LIMIT_RPS` | `10` | Client-side token bucket : requêtes/sec, **par utilisateur** (identité dérivée du Bearer OAuth). `0` = désactiver. |
| `BOOND_HTTP_RATE_LIMIT_BURST` | `20` | Taille du burst autorisé |

## Variables d'environnement – Logging

| Var | Défaut | Description |
|-----|--------|-------------|
| `LOG_LEVEL` | `info` | `trace`, `debug`, `info`, `warn`, `error`, `fatal` |
| `LOG_FORMAT` | `json` (prod) / `pretty` (dev) | `json` (structured, machine-readable) ou `pretty` (colorized, human-friendly) |

## Exemple derrière un reverse proxy (Traefik)

```yaml
services:
  traefik:
    image: traefik:v3.0
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
    command:
      - "--providers.docker=true"
      - "--entrypoints.websecure.address=:443"
      - "--certificatesresolvers.letsencrypt.acme.email=admin@example.com"
      - "--certificatesresolvers.letsencrypt.acme.storage=/letsencrypt/acme.json"
      - "--certificatesresolvers.letsencrypt.acme.httpchallenge.entrypoint=web"

  boondmanager-mcp:
    image: fauguste/boondmanager-mcp-server:2.0.0
    environment:
      MCP_TRANSPORT: http
      MCP_HTTP_PUBLIC_URL: https://mcp.example.com/mcp
      LOG_LEVEL: info
      LOG_FORMAT: json
    labels:
      - "traefik.enable=true"
      - "traefik.http.routers.mcp.rule=Host(`mcp.example.com`) && PathPrefix(`/mcp`)"
      - "traefik.http.routers.mcp.entrypoints=websecure"
      - "traefik.http.routers.mcp.tls.certresolver=letsencrypt"
      - "traefik.http.services.mcp.loadbalancer.server.port=3000"
    restart: unless-stopped
```

**Important** : `MCP_HTTP_PUBLIC_URL` doit pointer vers l'URL publique (celle vue par le client MCP), pas l'adresse interne Docker. Sinon le discovery metadata publiera l'URL interne et le client ne pourra pas atteindre le serveur OAuth.

## Déploiement sur Amazon Bedrock AgentCore Runtime

[AgentCore Runtime](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/runtime-mcp.html)
héberge des serveurs MCP en conteneur. Ce qu'il attend, et comment l'image s'y
conforme :

| Exigence AgentCore | Réglage |
|---|---|
| Image `linux/arm64` dans Amazon ECR | les images publiées sont multi-architecture (`linux/amd64`, `linux/arm64`) : les copier dans ECR, voir plus bas |
| Protocole `MCP` sur `0.0.0.0:8000/mcp` (port configurable de 8000 à 12000 via `protocolConfiguration`) | `MCP_HTTP_PORT=8000` ; `MCP_HTTP_HOST=0.0.0.0` et `MCP_HTTP_PATH=/mcp` sont déjà les valeurs de l'image |
| Streamable HTTP **sans état** | mode par défaut (`MCP_HTTP_STATEFUL=false`). AgentCore ajoute un en-tête `Mcp-Session-Id` aux requêtes qui n'en ont pas : le serveur l'accepte en mode sans état |

Variables à définir sur le runtime :

| Var | Valeur | Pourquoi |
|-----|--------|----------|
| `MCP_HTTP_PORT` | `8000` | port attendu par AgentCore pour le protocole MCP |
| `BOOND_HTTP_STATIC_AUTH` | `true` | AgentCore ne relaie pas de Bearer BoondManager propre à chaque utilisateur : le serveur agit avec un compte technique |
| `MCP_HTTP_API_KEY` | clé partagée | authentifie l'appelant, voir ci-dessous |
| `BOOND_DISABLE_UPDATE_CHECK` | `1` | inutile dans un runtime géré |

`MCP_HTTP_ALLOWED_HOSTS` et `MCP_HTTP_ALLOWED_ORIGINS` restent non définis :
le serveur écoute sur `0.0.0.0`, ces validations sont donc désactivées, et
AgentCore est le seul point d'entrée du conteneur.

### Authentification

- **Entrante** : AgentCore authentifie l'appelant (IAM SigV4, ou JWT avec un
  `customJWTAuthorizer`). En IAM, l'en-tête `Authorization` porte la signature
  AWS et **n'est pas transmis au conteneur** : présenter la clé
  `MCP_HTTP_API_KEY` dans l'en-tête `X-Api-Key`, et l'ajouter à
  `requestHeaderConfiguration.requestHeaderAllowlist` du runtime. *Ce
  passage d'en-tête n'a pas encore été vérifié sur un runtime réel.* Si
  AgentCore le refuse, `MCP_HTTP_INSECURE_STATIC_AUTH=1` reste possible : le
  périmètre est alors l'autorisation IAM `bedrock-agentcore:InvokeAgentRuntime`.
- **Sortante (BoondManager)** : identifiants du compte technique
  (`BOOND_USER_TOKEN` + `BOOND_CLIENT_TOKEN` + `BOOND_CLIENT_KEY`, ou
  `BOOND_API_TOKEN`). **Ne pas les mettre en clair dans `environmentVariables`** :
  quiconque peut lire la définition du runtime (`GetAgentRuntime`) les verrait.
  Lecture depuis AWS Secrets Manager : voir
  [#409](https://github.com/silamir/boondmanager-mcp-server/issues/409).

### Copier l'image dans ECR

AgentCore ne tire pas d'image depuis GHCR ni Docker Hub. Copier l'index
multi-architecture tel quel, sans reconstruire :

```bash
aws ecr get-login-password --region us-east-1 \
  | docker login --username AWS --password-stdin <compte>.dkr.ecr.us-east-1.amazonaws.com
docker buildx imagetools create \
  --tag <compte>.dkr.ecr.us-east-1.amazonaws.com/boondmanager-mcp-server:<version> \
  ghcr.io/silamir/boondmanager-mcp-server:<version>
```

### Tester en local comme AgentCore

```bash
docker run --rm --platform linux/arm64 -p 127.0.0.1:8000:8000 \
  -e MCP_HTTP_PORT=8000 -e BOOND_HTTP_STATIC_AUTH=true \
  -e MCP_HTTP_API_KEY="$CLE" -e BOOND_API_TOKEN="$JWT" \
  ghcr.io/silamir/boondmanager-mcp-server:<version>

# tools/list sans initialize préalable (sans état), avec l'en-tête ajouté par AgentCore
curl -s http://127.0.0.1:8000/mcp \
  -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \
  -H "X-Api-Key: $CLE" -H "Mcp-Session-Id: $(uuidgen)" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

Avec MCP Inspector : transport *Streamable HTTP*, URL
`http://127.0.0.1:8000/mcp`, en-tête `X-Api-Key`.

## Domaines couverts

**CRM & Commercial** : Candidats (10 tools), Ressources (15), Contacts (11), Sociétés (14), Opportunités (10)  
**Projets** : Projets (12), Positionnements (4), Livraisons/CRA (2), Achats (4)  
**Facturation** : Factures client (5), Factures fournisseur (2), Bons de commande (5), Paiements (2), Notes de frais (5), Produits (5)  
**RH & Temps** : Absences (5), Planning absences (1), Feuilles de temps (3), Contrats (2), Avantages (2)  
**Suivi d'activité** : Actions (4), Validations (2), Todolists (2)  
**Reporting** : Sociétés, Projets, Ressources, Synthèse, Plans de production (1 chacun)  
**Administration** : Comptes (2), Agences (2), Business Units (2), Poles (2), Roles (2), Calendriers (2), Drapeaux (2), Webhooks (2), Logs audit (2), Notifications (2), Fils de discussion (2), Application (2)

Catalogue complet : [`TOOLS.md`](https://github.com/silamir/boondmanager-mcp-server/blob/main/TOOLS.md)

## Healthcheck

`GET /healthz` répond sans authentification, hors validation `Host` et
`Origin`, avec `{ status, version, mode, sessions }`. Le `HEALTHCHECK` de
l'image l'utilise déjà ; pour un orchestrateur externe :

```yaml
healthcheck:
  test: ["CMD", "node", "-e", "fetch('http://127.0.0.1:'+process.env.MCP_HTTP_PORT+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
  interval: 30s
  timeout: 5s
  retries: 3
  start_period: 10s
```

## Provenance & SBOM

Chaque image publiée inclut :
- **Provenance** (SLSA Build L3) — atteste de la source GitHub + commit SHA + workflow
- **SBOM** (SPDX) — bill of materials pour audit de dépendances

Vérification :

```bash
docker buildx imagetools inspect \
  --format "{{ json .Provenance }}" \
  fauguste/boondmanager-mcp-server:2.0.0
```

## Support & Contributions

- **Source & Documentation** : [github.com/silamir/boondmanager-mcp-server](https://github.com/silamir/boondmanager-mcp-server)
- **Issues** : [GitHub Issues](https://github.com/silamir/boondmanager-mcp-server/issues)
- **Changelog** : [`CHANGELOG.md`](https://github.com/silamir/boondmanager-mcp-server/blob/main/CHANGELOG.md)
- **Licence** : Apache-2.0

Contributions welcome via pull requests. Tests requis (`npm test`) avant merge.

## Liens rapides

- **npm** : [npmjs.com/package/boondmanager-mcp-server](https://www.npmjs.com/package/boondmanager-mcp-server)
- **MCP Registry** : [registry.modelcontextprotocol.io](https://registry.modelcontextprotocol.io/)
- **GHCR** : [ghcr.io/silamir/boondmanager-mcp-server](https://github.com/silamir/boondmanager-mcp-server/pkgs/container/boondmanager-mcp-server)

---

**Multi-arch ready** : `linux/amd64` + `linux/arm64` (x86 servers + Apple Silicon / Graviton).
