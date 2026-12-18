# Changelog

All notable changes to this project will be documented in this file.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Corrections

- **Ville, code postal, fonction et SIRET des sociétés et contacts enregistrés** (`boond_companies_create`, `boond_companies_update`, `boond_contacts_create`, `boond_contacts_update`) : BoondManager ignore sans erreur un attribut inconnu, et les paramètres `city`, `title` et `siret` étaient envoyés tels quels. Ils sont maintenant envoyés sous les noms que l'API stocke (`town`, `function`, `registrationNumber`), vérifiés sur une instance de test. Nouveau paramètre `postcode` sur ces quatre outils. Les noms des paramètres ne changent pas.

### Documentation

- **Déploiement sur Amazon Bedrock AgentCore Runtime** (`README-docker.md`, issues #407 et #408) : exigences d'AgentCore et réglages correspondants (port `8000`, mode sans état, authentification statique), passage de la clé d'API en `X-Api-Key` quand l'entrée est en IAM SigV4, copie de l'image multi-architecture dans ECR, test local. Image `linux/arm64` vérifiée en local : `/healthz` répond, `tools/list` renvoie les 240 outils sans `initialize` préalable et avec un `Mcp-Session-Id` injecté comme le fait AgentCore.
- **Section Healthcheck corrigée** : elle affirmait qu'il n'existait pas de route de santé et proposait une requête `initialize` ; `GET /healthz` existe et sert au `HEALTHCHECK` de l'image.

## [2.22.0] - 2026-11-27

Lecture du plan de charge (app Resource Planner) d'une ressource ou d'un projet, et `boond_companies_provider_invoices` corrigé : il appelait une route inexistante. Deux outils ajoutés, aucun renommé. Catalogue : 240 outils.

### Added

- **Resource Planner (plan de charge) en lecture** : `boond_resource_planner_resource` (plan de charge mensuel d'une ressource sur tous ses projets) et `boond_resource_planner_project` (qui est planifié sur un projet, et combien de jours), sur les routes `/apps/resource-planner/resources/{id}_{AAAA-MM}` et `/apps/resource-planner/projects/{id}_{AAAA-MM}` de l'app Resource Planner. Ces routes sont absentes de la RAML publique : relevées dans le trafic de l'app, lues sur une instance réelle le 27/11/2026 avec les identifiants JWT du serveur. La réponse est résumée par ligne du planning (projet ou ressource, prestation, jours, dates) avec les chiffres du projet (signé, consommé, reste planifié). Le mois est validé au format `AAAA-MM` (BoondManager transforme `2027-13` en `2028-01` sans erreur). L'écriture du planning n'est pas exposée : jamais exercée. Domaine ajouté au profil `delivery`.

### Fixed

- **`boond_companies_provider_invoices` appelait une route inexistante** : `/companies/{id}/provider_invoices` (404 sur une instance réelle, en lecture), au lieu de `/companies/{id}/provider-invoices` (200, la graphie de la doc RAML). L'outil n'avait donc jamais fonctionné. `registerTabTools` refuse désormais à l'enregistrement un segment d'onglet qui n'est pas en kebab-case.

## [2.21.0] - 2026-11-27

Relais d'upload Google Drive pour `boond_documents_upload_slot`, factures fournisseur alignées sur toute la doc de l'API (rattachement d'une ressource ou du fournisseur en modification, nouveaux filtres de recherche) et `parentType` de `boond_documents_create` envoyé avec la casse attendue par l'API. Aucun nom d'outil ne change. Catalogue : 238 outils.

### Added

- **`boond_provider_invoices_update` rattache ou détache le fournisseur** : nouveau champ `provider: { companyId, contactId }` envoyé en `relationships.providerCompany` / `providerContact` (la doc de l'API, `providerInvoices/bodyPut.json`, exige les deux ensemble), et `provider: null` pour retirer les deux. Écriture jamais exercée sur une instance réelle.
- **`boond_provider_invoices_update` rattache une ressource** : nouveau champ `resourceId`, envoyé en `relationships.resource` comme à la création, pour rattacher à une ressource une facture électronique (Peppol) arrivée sans ressource, au lieu de la dupliquer puis de supprimer l'originale. La relation est absente de `providerInvoices/bodyPut.json`, mais l'API l'applique : exercé **en production** le 26/11/2026, faute de bac à sable, avec l'accord du propriétaire de l'instance (ressource d'une facture changée puis remise, autres champs intacts).
- **Le résumé de `boond_provider_invoices_search` affiche le numéro de TVA du fournisseur** (`vatNumber`, présent dans les lignes de liste), pour identifier une facture électronique arrivée sans ressource. La société fournisseur n'est pas affichée : aucune des 60 lignes de liste lues sur une instance réelle (26/11/2026) ne portait la relation `providerCompany`.
- **Relais d'upload Google Drive** (`BOOND_MCP_UPLOAD_RELAY=gdrive`) pour `boond_documents_upload_slot`, à côté de SharePoint : compte de service (`BOOND_MCP_GDRIVE_SERVICE_ACCOUNT_KEY`), dossier de transit dans un Drive partagé (`BOOND_MCP_GDRIVE_FOLDER_ID`, refusé hors Drive partagé), mêmes vérifications (taille, premiers octets) et suppression définitive en fin de cycle par `files.delete` (à défaut, mise à la corbeille, signalée dans les logs et dans la réponse ; ce repli n'a pas été exercé), nettoyage à chaque ouverture de slot des fichiers de transit de plus de 15 minutes. L'API Drive ne fournissant pas d'URL de lecture temporaire, le serveur lit le fichier et l'envoie à BoondManager en pièce jointe au lieu d'un `fileUrl` : aucun partage par lien n'est créé. Mise en place avec le minimum de droits dans le README. Cycle complet observé sur un Workspace réel jusqu'à un document créé dans BoondManager, suppression définitive et nettoyage compris ; le compte de service doit être Gestionnaire du Drive partagé lui-même et ce Drive doit autoriser le téléchargement.

### Fixed

- **`boond_documents_create` : `parentType` avec la bonne casse.** Sur une instance réelle, l'API a refusé `providerInvoice` (422) et accepté `providerinvoice`, la graphie de sa doc, alors que la doc écrit la plupart des noms composés en camelCase et trois tout en minuscules (`providerinvoice`, `followeddocument`, `appentity`). Un type documenté reçu avec une autre casse est ramené à sa graphie exacte avant l'envoi (une erreur de casse ne coûte plus un slot du relais) et la réponse le signale ; un type inconnu reste transmis tel quel. Le champ `parentType` liste désormais tous les types documentés avec ce qu'ils désignent (facture fournisseur, prestation, achat…), et un 422 de Boond sur `parentType` renvoie cette liste au lieu du seul message de l'API. Seul `providerinvoice` a été exercé (27/11/2026) ; pour les autres types, la graphie vient de la doc RAML. Un 422 sur `parentType` avec un type documenté renvoie d'abord à `parentId`, en rappelant que seule cette graphie-là a été exercée.
- Factures fournisseur, alignement sur la doc de l'API (`providerInvoices/bodyPost.json`, `bodyPut.json`) : `boond_provider_invoices_create` refuse une société fournisseur sans son contact (et l'inverse), que l'API exige ensemble ; `boond_provider_invoices_update` accepte `payments` (lien entre la facture et ses achats : `purchaseId`, état, montants HT / TTC, taux de TVA), écriture non vérifiée ; sa description signale que `paidDate` et `dueDate`, absents de la doc de modification, peuvent être ignorés ou refusés par l'API.
- Factures fournisseur, couverture complète de la doc de l'API : `boond_provider_invoices_search` filtre par montant (`amountType` `equal` / `between`, `amountColumn` HT / TTC, `amount`, `amountMin`, `amountMax`, et `amountCurrency`, sans laquelle Boond ignore le filtre de montant), par période personnalisée (`periodDynamic` `lastCustomPeriod` / `nextCustomPeriod` + `periodDynamicParameters` : les N unités complètes précédentes ou suivantes), par plusieurs ressources ou sociétés (`resources`, `companies`) et sans société (`withoutCompany`) ; filtres contrôlés en lecture sur une instance réelle le 27/11/2026 en comparant le nombre de lignes renvoyées au décompte attendu, sauf `withoutCompany` (aucune facture de l'instance n'a de société fournisseur) et `nextCustomPeriod` (aucune facture future) ; la création et la modification acceptent `mainManagerId`, `agencyId`, `poleId`, `billingDetailId` (`null` retire le pôle ou les coordonnées en modification) et `stateReason`, la création des `payments` par prestation, la modification `creationDate`, la devise et les taux. Écritures non vérifiées.
- **Relais d'upload : un échec de suppression de la copie de transit n'est plus passé sous silence** (SharePoint compris). Il est écrit dans les logs et, quand le document a bien été créé, indiqué dans la réponse de `boond_documents_create` (« copie de transit NON supprimée ») ; un refus de vérification du slot le mentionne aussi. Avant, l'erreur était ignorée et la réponse annonçait la copie supprimée.

## [2.20.0] - 2026-11-26

### Added

- Bons de commande : prestations et achats corrélés (relation `deliveriesPurchases`, bloc « Prestations / Achats corrélés » de l'interface Boond). `boond_orders_get` ajoute sous la fiche la liste des prestations / achats corrélés (`NOM Prénom - début - fin - MIS<id>`, `ACH<id> - titre`) et les autres prestations / achats du projet qui recoupent la période de la commande : la relation n'existe pas sur `GET /orders/{id}`, elle est lue en plus sur `GET /orders/{id}/information` (lecture vérifiée sur une instance réelle le 26/11/2026). `boond_orders_create` et `boond_orders_update` acceptent `deliveriesPurchases` (`[{ type: "delivery" | "purchase", id }]`), envoyé en `relationships.deliveriesPurchases` comme le décrit la doc RAML ; cette écriture n'est **pas vérifiée** (aucun essai sur un bac à sable) : le remplacement de toute la liste et l'effet d'une liste vide sont supposés. Les descriptions préviennent aussi que Boond peut recalculer les dates de la commande à partir des prestations corrélées, et qu'il faut relire la commande après écriture.

### Fixed

- CI : le workflow `Qlty coverage` est ignoré sur les pull requests ouvertes depuis un fork. GitHub n'y délivre pas de jeton OIDC, et la publication échouait avec `Unable to get ACTIONS_ID_TOKEN_REQUEST_URL`. La couverture de ces PR reste vérifiée par `ci.yml`. Aucun changement du serveur.

## [2.19.4] - 2026-11-26

Version corrective : les lignes des CRA créés ou modifiés par `boond_timesheets_create` / `boond_timesheets_update` sont désormais conservées par BoondManager, et `boond_provider_invoices_search` expose les filtres que l'API applique réellement. Mises à jour de dépendances. Aucun nom d'outil ne change. Catalogue : 238 outils.

### Fixed

- `boond_provider_invoices_search` : nouveaux filtres `providerInvoiceStates`, `sources`, `withoutResource`, `period` (`invoiceDate` / `invoicePeriod`) avec `startDate` / `endDate`, `periodDynamic` et tri `sort` / `order`, chacun vérifié sur l'API réelle le 26/11/2026 (total de lignes avec et sans le filtre). La doc RAML se trompe sur deux points : `sources` vaut 0 = saisie manuelle / 1 = facture électronique (elle annonce 1 / 2, et `sources=2` renvoie tout), et l'état se filtre par `providerInvoiceStates` (`states` est ignoré). Le résumé de liste affiche maintenant la date, les montants HT / TTC, l'origine et la ressource (ou « Sans ressource », une facture sans ressource n'ayant pas de clé `resource` dans la liste), au lieu du seul statut et de la référence.
- `boond_timesheets_create` / `boond_timesheets_update` : les lignes du CRA sont désormais numérotées (`row`, une par combinaison type d'unité d'œuvre / projet / prestation / lot). Sans ce champ, BoondManager répondait 200 mais ignorait toutes les lignes `regularTimes` : le CRA restait vide. Vérifié en production le 26/11/2026 (deux CRA créés par l'outil, de 20 et 21 lignes dont une journée partagée, toutes conservées). `exceptionalTimes` est numéroté de la même façon par analogie, sans avoir été testé.

### Changed

- Configuration Claude Code du dépôt alignée sur les bonnes pratiques officielles (https://code.claude.com/docs/fr/best-practices). `CLAUDE.md` passe de 1958 à ~110 lignes : il ne garde que les commandes, la définition de « terminé » et les pièges transverses ; les notes de conception sont déplacées telles quelles dans `.claude/rules/*.md`, chargées seulement quand on touche les fichiers concernés (`paths:`), et l'arborescence annotée dans `docs/architecture.md`. Ajouts : skills `/release` (procédure à jour avec les rulesets de `main`) et `add-tool`, sous-agent `reviewer` en lecture seule, `.claude/settings.json` (lecture de `.env` refusée, hook bloquant `git add -A` et l'édition des fichiers générés, Prettier après chaque édition de `src/`, hook `Stop` qui exige un `tsc` vert quand `src/` a changé), `.worktreeinclude` et `CLAUDE.local.md` ignoré par git. Aucun changement du serveur.
- Dépendances : `unpdf` 2.1.0 → 2.2.1, image de base Docker `node:24-alpine` rafraîchie, et les groupes de dépendances de développement (`eslint` 10.15.0, `typescript-eslint` 8.73.0, `vitest` 5.1.1) et de GitHub Actions (`qlty-action/coverage` 2.8.0).

## [2.19.3] - 2026-11-14

Version de maintenance : correctifs de sécurité transitifs (`hono`, `@hono/node-server`) et mises à jour de dépendances, dont `@modelcontextprotocol/sdk` 1.32.1 → 1.32.2 (révision de protocole négociée inchangée : `2025-11-25`) et `unpdf` 1.9.0 → 2.1.0. Aucun nom d'outil ne change. Catalogue : 238 outils.

### Security

- `hono` 4.13.13 → 4.13.18 (GHSA-4h7h-rv7c-7m2v, GHSA-h7mg-cq63-vhpq, GHSA-4m76-xfj5-7975, GHSA-46wx-v44x-9hh2 — sévérité modérée — et GHSA-3gg2-335m-rxc6 — faible) et `@hono/node-server` 2.0.12 → 2.1.6 (GHSA-rmxm-3fg6-px4f, modérée). Dépendances transitives du SDK MCP, qui n'utilise que `getRequestListener` de `@hono/node-server` : les fonctionnalités visées (`validator`, `RegExpRouter`, `css`, `mount`, `csrf`, `serveStatic`) ne sont pas employées par le serveur, la mise à jour solde les alertes des scanners.
- `minimatch` forcé en `^11.0.1` par un `overrides` npm (GHSA-g3hv-75wg-m249, déni de service par amplification de motifs). Dépendance de développement uniquement (ESLint) : rien n'est livré dans le paquet npm, le bundle `.mcpb` ni l'image Docker.

### Changed

- Dépendances : `@modelcontextprotocol/sdk` 1.32.1 → 1.32.2 (`LATEST_PROTOCOL_VERSION` toujours `2025-11-25` ; ses types `Transport` étant désormais alignés, l'adaptateur `asTransport()` de `transports/http.ts` est supprimé), `unpdf` 1.9.0 → 2.1.0, image de base Docker `node:24-alpine` rafraîchie, et les groupes de dépendances de développement (`eslint` 10.14.0, `typescript-eslint` 8.72.1, `vitest` 5.1.0) et de GitHub Actions.
- `unpdf` 2 déclare `node >= 24` alors que le serveur reste supporté à partir de Node 22 : l'installation sous Node 22 affiche un avertissement `EBADENGINE`, sans effet bloquant. L'extraction de texte des PDF est testée sous Node 22 en CI (le build `legacy` de pdf.js embarqué polyfille les API récentes qu'il utilise) ; un PDF dont l'extraction échouerait retombe, comme avant, sur la ressource brute avec un avertissement. L'image Docker tourne sous Node 24.
- CI : contrôles exigés par la règle de protection de `main` (Conventional Commits sur les commits et le titre de PR, Gitleaks, pre-commit, yamllint).
- README : table des matières.

## [2.19.2] - 2026-10-25

Version de maintenance : mises à jour de dépendances, dont `@modelcontextprotocol/sdk` 1.31.0 → 1.32.1 (révision de protocole négociée inchangée : `2025-11-25`), et correctifs de sécurité transitifs. Aucun nom d'outil ne change. Catalogue : 238 outils.

### Security

- `body-parser` 2.3.0 → 2.4.0 (GHSA-27r3-jxmh-p828, déni de service via des octets en fin de corps de requête compressé — sévérité haute) et `fast-uri` 3.1.8 → 3.1.9 (quatre avis de sévérité modérée), via `npm audit fix`. `ip-address` 10.7.2 → 10.7.4 et `hono` 4.13.7 → 4.13.13.

### Changed

- Dépendances : `@modelcontextprotocol/sdk` 1.31.0 → 1.32.1 (`LATEST_PROTOCOL_VERSION` toujours `2025-11-25`), `pino` 10.3.1 → 10.4.0, `unpdf` 1.8.1 → 1.9.0, `zod` 4.6.5 → 4.6.7, image de base Docker `node:24-alpine` rafraîchie, et les groupes de dépendances de développement et de GitHub Actions.
- CI : correction des constats zizmor remontés par Qlty (`artipacked`, `template-injection`, `cache-poisoning`).
- README : badges Qlty de maintenabilité et de couverture.

## [2.19.1] - 2026-10-08

Correctif : `boond_documents_create` accepte tout type d'entité parente (besoins et positionnements inclus). Mises à jour de dépendances, dont `@modelcontextprotocol/sdk` 1.30.1 → 1.31.0 (révision de protocole négociée inchangée : `2025-11-25`). Aucun nom d'outil ne change. Catalogue : 238 outils.

### Fixed

- **`boond_documents_create` accepte désormais n'importe quel type d'entité parente, besoins (`opportunity`) et positionnements inclus.** `parentType` était une énumération fermée de 23 valeurs qui ne contenait pas `opportunity` : joindre un fichier à un besoin / AO échouait côté connecteur (« le connecteur refuse le type opportunité ») alors que rien n'avait été envoyé à BoondManager. `parentType` devient une chaîne validée par motif (`^[A-Za-z][A-Za-z0-9]{0,63}$`, un mot alphanumérique sans espace ni séparateur) et est transmise telle quelle à `POST /documents` : l'API BoondManager reste l'autorité sur les types qu'elle accepte, et un type inconnu est refusé par elle (erreur remontée au modèle) sans qu'une liste figée côté MCP ait à suivre ses évolutions. `opportunity` est ajouté à la liste des types connus, reprise dans la description de l'outil pour guider le modèle ; les 23 valeurs existantes restent valides et inchangées. Vérifié sur un tenant de production : fichiers joints à un besoin (`opportunity`) et à un positionnement (`positioning`), visibles dans BoondManager. Aucun nom d'outil ne change. Catalogue : 238 outils.

### Changed

- Dépendances : `@modelcontextprotocol/sdk` 1.30.1 → 1.31.0 (`LATEST_PROTOCOL_VERSION` toujours `2025-11-25`), `proxy-addr` 2.0.7 → 2.0.8, `source-map-js` 1.2.1 → 1.2.2 et le groupe de dépendances de développement.
- CI : publication de la couverture de tests sur Qlty Cloud (rapport seulement, les seuils bloquants restent dans `ci.yml`).

## [2.19.0] - 2026-10-02

Relais d'upload pour joindre à BoondManager une pièce jointe de conversation (`boond_documents_upload_slot`, puis `uploadSlot` dans `boond_documents_create`), plus trois mises à jour de dépendances transitives (`ip-address`, `fast-uri`, `brace-expansion`). Aucun nom d'outil existant ne change. Catalogue : 238 outils.

### Added

- **Relais d'upload pour les pièces jointes de conversation : `boond_documents_upload_slot` + `uploadSlot` dans `boond_documents_create`.** Une pièce jointe glissée dans une conversation réside dans l'environnement d'exécution de code du client, ni à une URL publique ni sur le poste du serveur, et le modèle ne peut pas la retranscrire de façon fiable en base64. Le nouvel outil ouvre un slot à usage unique (15 min) sur un stockage de l'opérateur : le bac à sable y dépose le fichier en une requête `PUT` (commande `curl` fournie), sans que les octets passent par la sortie du modèle ; `boond_documents_create({ uploadSlot })` vérifie le fichier (taille, magic bytes), transmet à Boond une URL de lecture temporaire via `fileUrl`, puis le supprime définitivement, que Boond ait réussi ou non. Premier backend : **SharePoint** via Microsoft Graph (identifiants d'application Entra ID, permission `Sites.Selected` limitée à un site, `permanentDelete` sans corbeille). Désactivé par défaut (`BOOND_MCP_UPLOAD_RELAY`). Paramètre nommé `uploadSlot` et non `uploadId`, pour respecter l'invariant « tout `*Id` est un ID Boond numérique ». Vérifié sur un locataire de production : PDF joint à une conversation attaché intact à un candidat, bibliothèque de transit vide après coup, corbeilles de premier et second niveau vides. Le fichier déposé est retrouvé en listant le dossier du slot, et l'URL de lecture est prise dans le listing ou, à défaut, dans la redirection de `/content` : SharePoint ne renvoie pas toujours l'annotation `downloadUrl`. Catalogue : 238 outils.

## [2.18.0] - 2026-10-01

Écritures sur les onglets candidat, projection des relations dans `fields`, téléversement de fichiers locaux ou inline dans `boond_documents_create`, et date de règlement sur les factures. Aucun nom d'outil existant ne change ; aucun changement de comportement sans configuration (`filePath` reste désactivé tant que `BOOND_MCP_UPLOAD_DIRS` n'est pas défini).

### Fixed

- `boond_invoices_create` / `boond_invoices_update` acceptent `performedPaymentDate` (date de règlement effectif) et `paymentMethod`, attributs écrivables d'après `informationBodyPut.json` ; sans eux, passer une facture à « payée » laissait BoondManager dater le règlement du jour. Non vérifié en réel : que Boond conserve la date envoyée dans le même PUT que le changement d'état. Si elle est encore écrasée, rappeler `boond_invoices_update` une seconde fois avec ce seul champ.

### Added

- **Écriture des onglets candidat : `boond_candidates_technical_data_update` et `boond_candidates_administrative_update`** ([#318](https://github.com/silamir/boondmanager-mcp-server/pull/318)). `PUT /candidates/{id}/technical-data` (modes `merge` | `replace`, même fusion que côté ressources) et `PUT /candidates/{id}/administrative`. `boond_candidates_update` gagne `address`, `postcode`, `town`, `availability`, `mobilityAreas`, `globalEvaluation` et `informationComments`. Les deux nouveaux outils signalent les champs que l'API n'a pas renvoyés (BoondManager ignore sans erreur un attribut inconnu). Catalogue : 237 outils.
- **`fields` projette aussi les relations** ([#319](https://github.com/silamir/boondmanager-mcp-server/pull/319)) : un nom absent des attributs mais présent dans `relationships` (`dependsOn` sur les actions / positionnements…) est rendu `type#id` (une liste pour une relation multiple), sur la sortie texte comme dans `structuredContent`. Lister des actions avec l'entité à laquelle elles sont rattachées ne demande plus un `_get` par ligne.
- **`boond_documents_create` : téléversement d'un fichier local (`filePath`) ou inline (`fileContent` + `fileName`), en plus de `fileUrl`.** Jusqu'ici, attacher un document imposait de l'héberger sur une URL https publique et anonyme — impraticable pour un CV reçu par mail ou un justificatif glissé dans la conversation, et inacceptable pour des pièces RH ou contractuelles. Exactement une source par appel (contrôle dans le handler, message de correction explicite). `filePath` : **désactivé par défaut**, activé par `BOOND_MCP_UPLOAD_DIRS` (répertoires autorisés, chemins absolus) ; confinement vérifié sur le `realpath` des deux côtés (`..` et liens symboliques sortants refusés) ; plafond `BOOND_MCP_UPLOAD_MAX_BYTES` (20 Mo par défaut) ; refusé en transport HTTP, où le serveur ne tourne pas sur le poste de l'utilisateur. `fileContent` : base64 (préfixe `data:` accepté), tous transports, plafonné à 2 Mo — chaque octet coûte ~1,33 caractère de sortie au modèle. Les deux sources sont typées par **magic bytes** contre une liste blanche (PDF, DOCX/XLSX/PPTX, ODT/ODS, DOC/XLS/PPT, RTF, PNG, JPEG, GIF, WebP) ; l'extension ne sert qu'à départager les membres d'un conteneur ZIP/OLE et doit être cohérente avec le contenu. `apiUploadForm` accepte une partie binaire optionnelle (`DOCUMENT_UPLOAD_FILE_FIELD = "file"`). La RAML ne documente pas le corps de `POST /documents` : le nom de la partie multipart a été **vérifié sur un tenant de production** (PDF attaché à un candidat via `filePath`, visible et intact dans l'interface). `fileContent` ne sert qu'aux appelants qui détiennent déjà les octets : un modèle ne retranscrit pas de façon fiable une pièce jointe de conversation en base64. `fileUrl` inchangé ; aucun changement de comportement sans configuration.

### Changed

- `resolveTransport()` déplacé de `index.ts` vers `src/config/transport-kind.ts`, pour que les outils dont le comportement dépend du transport lisent la même règle que le point d'entrée.

## [2.17.0] - 2026-09-26

Clôture de l'**audit technique et fonctionnel v2.16.0** (#265, 40 tickets) : les 21 tickets encore ouverts au matin du 26 septembre ont été livrés en une PR chacun (#291 → #312), CI verte à chaque merge. Le catalogue passe de **185 à 235 outils, 13 à 24 prompts, 22 à 48 ressources, 38 à 42 domaines** ; `tools/list` de 382 à ~500 Kio (plafond CI relevé à 560 Kio, leviers `BOOND_MCP_PROFILE` / `BOOND_MCP_ICONS=0` inchangés). Aucun nom d'outil existant ne change ; deux schémas deviennent plus stricts (`boond_absences_search` exige `startMonth` / `endMonth`, `period` devient une énumération sur sept recherches) et `boond_documents_get` renvoie par défaut le texte extrait (`mode: "raw"` pour l'ancien comportement).

**Ce qui est vérifié et ce qui ne l'est pas.** Les lectures ont été rejouées sur le tenant de production le jour même (smoke test 39/39, filtres de #248 mesurés sur `meta.totals.rows`, sondes de forme des routes d'écriture). Les nouveaux **corps d'écriture** — validations, drapeaux, todolists, avantages, inactivités, formulaires, regroupements, `update` des entités finance — sont déduits de la RAML et des modèles du dictionnaire et n'ont pas été exercés (tenant de production) ; chaque description le dit, et #311 liste ce qu'il reste à éprouver sur un tenant de test. Nouvelle dépendance runtime : `unpdf` (extraction de texte des PDF, 2 Mo, sans binaire natif) ; `pino-pretty` sort des dépendances de production.

### Added

- **Alertes du tableau de bord : `boond_alerts_search`, ressource `boond://alerts/me`, prompt `attention_du_jour`** ([#255](https://github.com/silamir/boondmanager-mcp-server/issues/255)). BoondManager calcule déjà les alertes du tableau de bord (fins de contrat et de période d'essai, CRA manquants, factures en retard, prestations qui se terminent, opportunités sans action) et aucun outil ne les exposait : les prompts recomposaient ces règles à coups de recherches. Nouveau domaine `alerts` (dans les cinq profils) : `boond_alerts_search` (`GET /alerts` — la RAML ne documente aucun paramètre, seule la projection `fields` côté client est offerte), la ressource `boond://alerts/me` (même liste en JSON, gated par le domaine, bornée à `MAX_RESOURCE_BYTES`) et le prompt `attention_du_jour` (+ miroir) qui lit la ressource, classe par urgence et propose l'outil qui traite chaque module. Rendu d'après `models.alert` (`module`, `indicator`, `state`, `params`, rapport quotidien / hebdomadaire), **non éprouvé** en maintenance — dit dans la description. Catalogue : 235 outils, 24 prompts, 48 ressources, 42 domaines.
- **Domaines `inactivities`, `forms`, `groupments` et sondes du moniteur API** ([#256](https://github.com/silamir/boondmanager-mcp-server/issues/256)). Trois domaines de l'API sans aucun outil : périodes d'inactivité / intercontrat (la métrique n°1 d'une ESN), formulaires (entretiens annuels, bilans de fin de mission, évaluations) et regroupements de prestations (facturation multi-prestations). Chacun ne documente que `post` (pas de liste), `default` et `rights` : `boond_{inactivities,forms,groupments}_default`, `_get`, `_create`, plus `boond_groupments_update` (`PUT /groupments/{id}`). Corps déduits de `models.inactivity` / `form` / `groupment` — **non éprouvés** (tenant de production, maintenance en cours), dit dans chaque description et dans CLAUDE.md. `form` entre dans les entités de `boond_tasks_get`. Profils : `delivery` gagne les trois, `recruiting` gagne `forms`. Le moniteur API (`api-monitor.mjs`) sonde désormais `quotations`, `kilometricExpenses`, `targets`, `workflows`, `warnings`, `savedSearches`, `tasks`, `attachedFlags` — `targets/search.raml` et `attachedFlags/search.raml` répondent déjà 200 sur le site de doc, `quotations` 404 (pas de domaine devis tant que la RAML n'existe pas). Catalogue : 233 outils, 41 domaines.
- **Écritures sur les drapeaux, todolists et avantages ; lecture des tâches et des drapeaux posés** ([#254](https://github.com/silamir/boondmanager-mcp-server/issues/254)). Le serveur écrit là où la RAML le documente : `boond_flags_create` (`POST /flags`), `boond_flags_attach` / `boond_flags_detach` (`POST` / `DELETE /attached-flags` — le tagging en masse : trier une liste puis marquer fiche par fiche), `boond_flags_attached` (`GET /{entité}/{id}/attached-flags`, 11 entités), `boond_tasks_get` (`GET /{entité}/{id}/tasks`, 14 entités, un outil paramétré plutôt que 14 onglets), `boond_todolists_create` (`POST /todolists`), `boond_advantages_default` (`GET /advantages/default`) et `boond_advantages_create` (`POST /advantages`). Non exposés parce que non documentés : la création de tâche (`tasks.raml` n'a que `get`, pas de collection `/tasks`) et la création de fil (`models.thread` est vide). Corps déduits de `models.flag` / `todolist` / `advantage` et **non éprouvés** sur un tenant de test — dit dans chaque description et dans CLAUDE.md. Catalogue : 223 outils.
- **`boond_absences_default` et `boond_rights_get` — les endpoints `default` et `rights`** ([#257](https://github.com/silamir/boondmanager-mcp-server/issues/257)). `*/default.raml` existe sur ~25 domaines et seuls les frais et les CRA l'exploitaient ; `boond_absences_default(resourceId, agencyId?)` lit `GET /absences-reports/default` et rend les **types d'absence** (RTT, maladie, congés… avec leur code `reference`) depuis `workUnitTypesAllowed` de la ressource incluse — publiés nulle part ailleurs — et les valeurs par défaut de la demande ; `AbsenceCreateSchema.workUnitTypeReference` y renvoie au lieu d'un « défaut 1 » deviné. `*/rights.raml` existe sur ~20 domaines et aucun outil ne l'exposait ; `boond_rights_get(entity, id)` lit `GET /{entité}/{id}/rights` pour 21 entités (énumération réduite par la politique d'accès) et rend les droits tels quels — un 403 évité coûte moins qu'un 403 expliqué ; les descriptions des `*_update` / `*_delete` de ces entités le mentionnent. Catalogue : 215 outils.
- **`boond_documents_get` rend les documents lisibles : texte extrait des PDF / DOCX, images en contenu MCP `image`** ([#263](https://github.com/silamir/boondmanager-mcp-server/issues/263), reprend #181). Tout binaire partait en ressource embarquée base64 : un justificatif scanné n'était pas *vu* par le modèle, et un CV PDF de 5 Mio coûtait ~6,6 Mo de contexte pour quelques Ko de texte. Nouveau paramètre `mode` (`text` par défaut, `raw` = comportement précédent). En `text` : PDF → texte via `unpdf` (build serverless de pdf.js, sans binaire natif), DOCX → texte via un lecteur zip maison sur `node:zlib` (`word/document.xml`, paragraphes / tabulations / entités décodées), bornés à `CHARACTER_LIMIT` avec taille et nombre de pages d'origine en en-tête ; image PNG / JPEG / GIF / WebP → contenu `image` jusqu'à `MAX_IMAGE_BYTES` (2 Mio), au-delà ressource embarquée avec un mot d'explication ; PDF scanné / chiffré / illisible → fichier tel quel **avec avertissement**, pas d'erreur. Fixtures construites en code dans les tests (PDF minimal, zip STORED / DEFLATE). `traiter_note_de_frais` (justificatif) et `preparation_entretien` (CV) en dépendent.
- **Prompt `ingest_communication`** ([#180](https://github.com/silamir/boondmanager-mcp-server/issues/180), rouvert par #264) : un e-mail, un compte rendu d'appel ou une note collés → contact, société et action créés ou rattachés. Sans Sampling (déprécié par la spec 2026-07-28 et implémenté par aucun client Claude) : c'est le modèle qui extrait, le serveur fournit le runbook. Déduplication **avant** toute création par `boond_find` (`entity: "contact"` + `email`, puis nom ; société par nom ou domaine), plan d'écriture présenté et **validé explicitement** avant les appels, écriture dans l'ordre des dépendances (`boond_companies_create` → `boond_contacts_create` → `boond_actions_create` avec `typeOf` lu dans `boond://dictionary/actions/contacts`), rattachement optionnel à une opportunité. Catalogue : 213 outils, 23 prompts.
- **Huit workflows ESN : `relance_cra`, `absences_a_valider`, `marge_projet`, `preparation_entretien`, `preparation_rdv_client`, `relance_devis`, `purge_rgpd_candidats`, `preparation_facturation`** ([#259](https://github.com/silamir/boondmanager-mcp-server/issues/259)), chacun avec son miroir `boond_workflow_*`. Les runbooks encodent les filtres exacts : `validationStates` / `documentTypes` sur `boond_validations_search` puis `boond_validations_update` **une décision à la fois après accord** (relance CRA, absences), `period: "running"` + `boond_orders_invoices` (`deltaInvoicedExcludingTax` = reste à facturer) pour la facturation, `states` impayés + `period: "expectedPayment"` et `boond_actions_search` borné pour le brief client, `boond://dictionary/states/opportunities` puis `opportunityStates` pour les devis, `period: "updated"` + pagination complète + `boond_candidates_delete` **un par appel** (elicitation) pour la purge RGPD, simulation / productivité / `boond_reporting_projects` pour la marge, agrégat `boond://candidate/{id}` + `boond_documents_get` (CV) pour l'entretien. Dates et mois calculés côté serveur (`periodBounds`), périmètre partagé (`managerScope` : `perimeterManagers` explicite ou `perimeterDynamic: ['managers']`), `resolveEntity` connaît désormais `candidate` et `contact` (complétion sur `candidate_id` / `contact_id`). Profils : `invoices` rejoint `sales` (brief client), `timesheets` + `deliveries` rejoignent `finance` (facturation), `contracts` rejoint `delivery` (`alertes_contrats`, #253) — sinon ces runbooks n'apparaissaient dans aucun profil ; table de `docs/access-control.md` recalculée. Catalogue : 212 outils, 22 prompts.
- **`boond_validations_update` : approuver ou refuser un CRA, une note de frais ou une demande d'absence** ([#251](https://github.com/silamir/boondmanager-mcp-server/issues/251)). `boond_validations_search` / `_get` ne faisaient que lire ; la tâche de fin de mois la plus fréquente d'un manager n'avait pas d'outil. `boond_validations_update(id, decision: validate | reject, reason?)` envoie `PUT /validations/{id}` avec `state: validated | rejected` (le vocabulaire de `validationStates` dans la RAML) et `reason`, d'après `models.validation` du dictionnaire ; sortie `{ id, decided, state, documentType, documentId }` (document lu dans `dependsOn`). Un **refus** demande confirmation à l'utilisateur final par elicitation quand le client la supporte — `confirmChoice()`, généralisation de la mécanique de `confirmDeletion` (énumération titrée, `cancel` présélectionné, même valeur sur le fil), désactivable par `BOOND_MCP_CONFIRM_REJECT=0` ; une confirmation refusée renvoie `decided: false` sans appel API. Opération `update`, donc masquée en `READ_ONLY`. **Limite** : aucune RAML ne documente l'écriture et la route n'a pas été éprouvée (tenant de production) — dit dans la description et dans CLAUDE.md. Catalogue : 204 outils.
- **`boond_find` : résolution nom / e-mail → ID pour candidats, ressources, contacts, sociétés, opportunités et projets** ([#262](https://github.com/silamir/boondmanager-mcp-server/issues/262)). Tous les outils prennent des IDs et seuls les prompts résolvaient un libellé : « mets à jour la fiche de Jean Dupont » coûtait un `_search` avec le bon `keywordsType`, un choix parmi les homonymes, puis le `_get`. `boond_find(entity, query, email?)` choisit le champ à interroger (`fullName` essayé dans les deux ordres — l'API attend `NOM#PRENOM` et l'utilisateur écrit l'un ou l'autre —, puis texte libre ; `name` pour les sociétés ; `emails` quand `email` est fourni), 10 résultats au plus, et renvoie `structuredContent.match.id` quand exactement un résultat porte le libellé (casse et accents ignorés, les deux ordres Prénom/Nom acceptés). **Plusieurs correspondances exactes = `isError`** avec la liste (ID + titre / e-mail / ville) à soumettre à l'utilisateur, jamais un choix silencieux ; aucune correspondance exacte = liste sans `match`. Les entités proposées suivent la politique d'accès (`BOOND_MCP_PROFILE=finance` ne propose que `company`, `opportunity`, `project`). Les descriptions des `_get` / `_update` des six entités renvoient vers `boond_find` quand seul le nom est connu. Catalogue : 203 outils.
- **`update` sur contracts, deliveries, payments, provider-invoices et purchases, `delete` sur deliveries, payments et provider-invoices** ([#252](https://github.com/silamir/boondmanager-mcp-server/issues/252)). Ces entités se créaient sans jamais pouvoir se corriger : prolonger une prestation (`endDate`), changer un TJM, régulariser un paiement (`performedDate`, montant, état), marquer une facture fournisseur payée (`paidDate`), corriger un achat, prolonger un CDD ou saisir une fin de période d'essai. Huit outils via la factory : `PUT /purchases/{id}/information` (documenté dans la RAML) ; contracts, deliveries, payments et provider-invoices n'ont pas d'`information.raml` (404 sur le site de doc) et écrivent sur la ressource de base, comme `/actions/{id}` et `/times-reports/{id}`. Schémas d'update attribut par attribut d'après `models.<entité>` du dictionnaire, jamais de déplacement de relation ; `state` passe de `z.number()` nu à `stateField` sur les quatre créations concernées, avec quatre lignes dans la table de vérité `state-writability.test.ts` (entier de `setting.state.*`, chemin d'écriture **non éprouvé** — tenant de production, voir CLAUDE.md). Correction au passage : `note` est mappé vers `informationComments` sur `boond_contracts_create` et `boond_purchases_create` (aucun des deux modèles n'a de `note`, l'attribut partait dans le vide). `boond_purchases_delete` renvoie vers `boond_purchases_update` au lieu de « aucun outil de mise à jour n'existe ». Catalogue : 202 outils.
- **`boond_contracts_search` (recherche composée), `boond_resources_contracts` et prompt `alertes_contrats`** ([#253](https://github.com/silamir/boondmanager-mcp-server/issues/253)). Sondé le 2026-09-26 : `GET /contracts` répond la page 403 du WAF (la RAML ne documente que `post`) et `GET /resources/{id}/contracts` 404 — BoondManager n'a **pas de liste de contrats**. Le seul chemin de lecture est `/resources/{id}/administrative`, dont le `included` porte les contrats complets… que le rendu d'onglet ignorait (on ne voyait que les IDs, un `boond_contracts_get` par contrat). `boond_resources_contracts` (onglet virtuel) les rend une ligne par contrat (ressource, type, dates, fin de période d'essai, motif de fin). `boond_contracts_search` compose : sélection des ressources (`keywords`, `perimeter*`, `resourceStates`, `page` / `pageSize`), une lecture administrative par ressource (4 en parallèle, progression notifiée), puis `contractTypes` et `period` (`running` / `ending` / `starting` / `probationEnding`) + `startDate` / `endDate` appliqués côté serveur — « contrats qui se terminent ce mois », « périodes d'essai qui expirent », « CDD à renouveler » deviennent un appel. Prompt `alertes_contrats` (+ miroir `boond_workflow_alertes_contrats`) : fenêtre calculée côté serveur, deux passes (`ending`, `probationEnding`), vérification du contrat suivant via `boond_resources_contracts`, dictionnaires `typeOf/contracts` et `states/probations`. Catalogue : 194 outils, 14 prompts.
- **Filtres d'état, de périmètre, de type et de période sur `boond_{invoices,orders,actions,timesheets,absences,deliveries,payments}_search`** ([#248](https://github.com/silamir/boondmanager-mcp-server/issues/248)). Ces sept schémas n'offraient ni états, ni `perimeter*`, ni types : « factures impayées de mon agence » ou « CRA en attente de validation » exigeaient de tout télécharger puis de trier côté modèle, et `factures_a_relancer` s'arrêtait à 100 lignes. Les paramètres officiels de chaque `search.raml` sont ajoutés, chacun **vérifié en lecture sur l'API** le 2026-09-26 (`meta.totals.rows` avec / sans le filtre) : `states` + `closed` + `creditNote` + `period` (invoices), `states` + `customerAgreement` + `exceededOrderedTurnover` (orders), `actionTypes` + `period` (actions), `validationStates` (chaînes `waitingForValidation | validated | rejected`) + `resourceTypes` + `closed` (timesheets / absences), `deliveryStates` + `projectStates` + `projectTypes` + `transferType` + `period: running…` (deliveries), `paymentStates` + `paymentMethods` + `purchaseTypes` + `period: expected…` (payments), et sur les sept : les six `perimeter*` (trait RAML `searchable` — `perimeterDynamic=data` réduit bien chacune des listes), `periodDynamic` (today, thisWeek, lastMonth, untilToday…), `flags`, `sort` / `order`. Nouvelles références liées : `contactId` / `orderId` (invoices), `opportunityId` / `projectId` / `orderId` / `invoiceId` (actions), `resourceId` / `opportunityId` (deliveries), `resourceId` (timesheets), `contactId` (orders, payments) — toutes converties en `keywords` et couvertes par le test table-driven. `ENDPOINT_FILTER_ALIASES` couvre les sept endpoints (`states` sur /payments → `paymentStates`, sur /times-reports → `validationStates` en chaînes, `typeOf` sur /actions → `actionTypes`…). `factures_a_relancer` lit d'abord `boond://dictionary/states/invoices`, filtre côté API (`states`, `period: "expectedPayment"`, `creditNote: false`) et pagine jusqu'au bout — plus de tri côté agent.
- **24 dictionnaires supplémentaires et `boond://application/current-user/rights`** ([#261](https://github.com/silamir/boondmanager-mcp-server/issues/261)). Chemins vérifiés sur le `/application/dictionary` réel le 2026-09-26 : `states/{deliveries,payments,purchases,provider-invoices,products,quotations,probations}`, `typeOf/{contracts,deliveries,purchases,activities}`, `actions/{candidates,contacts,resources,opportunities,projects,invoices,orders}` (les types d'action sont déclarés **par entité de rattachement**, `setting.action.<entity>` — c'est le `typeOf` que `boond_actions_create` exige, qui coûtait jusqu'ici un appel `boond_application_dictionary`), `sources` (candidats), `origins` (opportunités), `paymentMethods`, `paymentTerms`, `taxRates`, `contractEndReasons`. Non publiés par l'API, donc absents à dessein et documentés dans le source : `states/contracts`, `states/validations` (chaînes de workflow, #250), les types d'absence (`/absences-reports/default`, #257), `typeOf/{candidates,opportunities,companies}`. Nouvelle ressource `boond://application/current-user/rights` : vue condensée du payload `current-user` (niveau, agences / pôles / BU, apps installées, et par entité `creation` / `deletion` + flags de périmètre de recherche actifs) — les 8 prompts qui reconstituaient le périmètre par `current_user` + `resources_search` ont désormais une lecture directe, sans les ~100 Ko de droits par champ. Catalogue : 47 ressources. `SERVER_INSTRUCTIONS` et le README listent les nouvelles URI.
- **Onglets `information` / `actions` sur les factures, `information` / `actions` / `invoices` sur les commandes, `information` sur les achats** ([#258](https://github.com/silamir/boondmanager-mcp-server/issues/258)). `ENTITY_TABS.invoices` et `.orders` étaient définis depuis des mois sans qu'aucun `registerTabTools` ne les enregistre. Sondé en lecture le 2026-09-26 : `/invoices/{id}/information`, `/invoices/{id}/actions`, `/orders/{id}/information`, `/orders/{id}/actions`, `/orders/{id}/invoices` et `/purchases/{id}/information` répondent 200 ; `GET /invoices/{id}/billable-items` répond **403** « Potential missing contractual feature(s): labs, appsNoCode » (route sous licence, absente de la RAML) et `/purchases/{id}/actions` 404 — les deux sont retirés de / absents de `ENTITY_TABS`, avec le constat en commentaire. Six outils : `boond_invoices_information`, `boond_invoices_actions`, `boond_orders_information`, `boond_orders_actions`, `boond_orders_invoices`, `boond_purchases_information` (191 outils). `formatTabResponse` rend désormais les agrégats de `meta.totals` (tout sauf `rows`) en tête : `boond_orders_invoices` publie ainsi commandé HT, facturé HT/TTC, reste à facturer (`deltaInvoicedExcludingTax`) et répartition par état — la matière de la préparation de facturation (#259).
- **CI : `format:check`, `npm audit`, build Docker sur PR, garde de taille `tools/list` et smoke test live optionnel** ([#244](https://github.com/silamir/boondmanager-mcp-server/issues/244)). (1) `npm run format:check` (cinq fichiers avaient dérivé, corrigés ici) et `npm audit --omit=dev --audit-level=high` sur Node 22. (2) Job `docker-build` : l'image n'était construite qu'à la release ; elle est désormais construite (sans push) sur chaque PR et son `/healthz` sondé. (3) Job `tools-list-size` : `scripts/measure-tools-list.mjs` lance `dist/index.js` en stdio et mesure les octets réels de `tools/list` (382 Kio, 185 outils) ; échec au-delà de `MAX_TOOLS_LIST_KIB` (480) et commentaire épinglé sur la PR avec le delta contre la branche de base. (4) `scripts/smoke-live.mjs` + `smoke-live.yml` (`workflow_dispatch` + nocturne, gated sur les secrets `BOOND_SANDBOX_*`, jamais sur PR) : `current-user`, un `*_search` par domaine en `pageSize: 1`, un `*_get`, et l'assertion #247 qu'un `companyId` réduit `meta.totals.rows`. **Lecture seule.** Sa première exécution a révélé que `GET /absences-reports` exige `startMonth` / `endMonth` (422 `1017` sinon) alors que `boond_absences_search` les déclarait optionnels : ils sont désormais obligatoires (`YYYY-MM`), avec test de schéma.
- **Journal d'accès HTTP, log par outil, logs du client BoondManager et `corrId` propagé de bout en bout** ([#236](https://github.com/silamir/boondmanager-mcp-server/issues/236)). Le logger structuré existait mais n'était presque pas alimenté : aucun journal d'accès (les 401/403/413 n'étaient pas loggés), aucune trace par outil, `boond-client` ne loggait ni retry, ni 429, ni timeout, et `req.url` était loggé avec sa query string. Désormais : (1) **transport HTTP** — une ligne par requête `{ corrId, method, path, status, durationMs }` (`warn` + `reason` sur les rejets 401/403/413/400/404/405/503, `error` sur 5xx, `/healthz` en `debug`, `aborted` si le client est parti avant la réponse), `path` **sans** query string ; (2) **outils** — `{ corrId, tool, durationMs, ok, chars }` en `info` pour chaque `tools/call`, via le wrapper unique `instrumentHandlers()` (ex-`propagateRequestSignal`) de `registration-decorators.ts`, `warn` + relance sur un handler qui lève ; (3) **client Boond** — `debug` par tentative (méthode, chemin, statut, durée, n° de tentative), `warn` sur retry (cause, `backoffMs`), 429 final et timeout, jamais la query string ni les en-têtes ; (4) **corrélation** — `corrId` = `trace-id` du `_meta.traceparent` envoyé par le client (SEP-414, validé), sinon l'id généré par le transport HTTP, sinon un id neuf (stdio) ; envoyé à BoondManager en `X-Request-Id`, `traceparent` transmis tel quel. **`baggage` n'est jamais lu ni loggé.** Pas de SDK OpenTelemetry : propagation d'en-têtes seulement. Tests : `registration-decorators.test.ts`, `http/observability.test.ts`, `request-context.test.ts`, et bout-en-bout dans `http.test.ts` (le `X-Request-Id` reçu par BoondManager est le `corrId` du journal d'accès et de la ligne outil).
- **`notifications/cancelled` interrompt réellement l'appel BoondManager** ([#231](https://github.com/silamir/boondmanager-mcp-server/issues/231)). Aucun handler ne transmettait `extra.signal` (l'`AbortSignal` que le SDK déclenche sur `notifications/cancelled` ou à la fermeture du transport) au client HTTP : un `/actions` chunké (jusqu'à 5 appels séquentiels), un `boond_reporting_*` de plusieurs dizaines de secondes ou un téléchargement de 5 Mio continuaient jusqu'au bout après l'annulation, en consommant le rate limiter et le quota Boond. Le signal voyage désormais dans un `AsyncLocalStorage` (`services/request-context.ts`) : `propagateRequestSignal()` enveloppe chaque handler d'outil, de prompt et de ressource enregistré via `registerAll`, et `send()` le compose avec le timeout (`AbortSignal.any`) — ~180 signatures inchangées. Vérifié avant chaque tentative, dans la file du rate limiter (`TokenBucket.acquire(signal)` rejette immédiatement sans empoisonner la chaîne), pendant le `fetch` (le flux d'un téléchargement est coupé aussi), pendant un backoff de retry et donc entre deux chunks d'`apiSearch`. Une annulation remonte en `RequestCancelledError` (`name: "AbortError"`, endpoint nommé), n'est jamais rejouée et n'est pas confondue avec un timeout. Le chargement du dictionnaire — promesse partagée entre appelants (#226) — s'exécute hors du signal (`withoutRequestSignal`), sinon l'annulation d'un client rejetait le dictionnaire pour tous. Tests : unitaires sur le contexte et le bucket, `http/cancellation.test.ts` (8 scénarios), et bout-en-bout dans `server.test.ts` : un `tools/call` et un `resources/read` annulés côté client via un vrai client MCP → le signal passé à `fetch` est bien déclenché.

### Security

- **Rate limiter et sessions HTTP isolés par utilisateur en mode OAuth** ([#232](https://github.com/silamir/boondmanager-mcp-server/issues/232)). (1) Le client BoondManager instanciait **un** token bucket par processus : en HTTP OAuth multi-utilisateurs, la rafale d'un utilisateur ralentissait tous les autres et un seul client bogué pouvait tenir tout le déploiement à la limite. Le bucket est désormais indexé par identité d'appelant (`sha256(Bearer)` en OAuth, identité constante `env` en stdio / static auth — un seul bucket, comportement inchangé), LRU borné à 500 entrées ; la limite `BOOND_HTTP_RATE_LIMIT_RPS` devient *par identité*. (2) En mode stateful, une session n'était pas liée au token qui l'avait créée : quiconque connaissait un `Mcp-Session-Id` (fuite de log, proxy) et envoyait n'importe quel Bearer pouvait ouvrir son flux GET SSE, lire ses notifications de progression ou répondre à ses confirmations de suppression. Chaque session enregistre l'identité de son `initialize` ; une requête portant un autre Bearer reçoit `404 Session not found`, **identique** à une session inconnue (qui passe elle aussi de `400` à `404` hors `initialize`), sans divulguer l'existence de la session.
- **`BOOND_HTTP_STATIC_AUTH` exige désormais une clé d'API hors loopback** ([#230](https://github.com/silamir/boondmanager-mcp-server/issues/230)). En mode static auth, le transport HTTP tourne avec les credentials env de l'opérateur et le Bearer n'est plus vérifié : quiconque atteignait le port obtenait les droits BoondManager de l'opérateur (lecture et écriture), les contrôles Host/Origin étant de surcroît désactivés hors loopback — le bind par défaut de l'image Docker. Le mode n'était documenté que dans le CHANGELOG. Nouvelle variable `MCP_HTTP_API_KEY` : le client la présente en `Authorization: Bearer <clé>` ou `X-Api-Key: <clé>`, comparaison en temps constant (`timingSafeEqual`), absente ou fausse → `401` avec `WWW-Authenticate: Bearer realm="…"`. Le serveur **refuse de démarrer** en static auth sur un bind non-loopback sans clé, sauf `MCP_HTTP_INSECURE_STATIC_AUTH=1` explicite ; un avertissement au démarrage rappelle le périmètre du mode. `/healthz` reste ouvert. Documenté dans CLAUDE.md, README (« Configuration »), `docs/oauth.md` et `README-docker.md`.

### Changed

- **`noUncheckedIndexedAccess` et `exactOptionalPropertyTypes` activés** ([#289](https://github.com/silamir/boondmanager-mcp-server/issues/289), suite de #245). 32 accès indexés sont gardés ou défaut-és (`?? …`), aucun `!` : capture groups de `periods.ts` / `request-context.ts` / `download.ts`, lignes de Levenshtein de `filter-aliases.ts`, tuple semver de `update-checker.ts`, `tabResults[i]` de `templates.ts`. Les cinq handlers `create` qui castaient encore `body.data.relationships` (`absences`, `actions`, `contacts`, `positionings`, `projects`) passent leurs relations par le quatrième argument de `buildJsonApiBody` — le contrat déjà énoncé dans CLAUDE.md. Treize sites passaient `undefined` à une propriété optionnelle : spreads conditionnels (`projectEntity`, `apiDownload`, `apiRequest`, `tabDescription`, `registerTabTools`, `instrumentHandlers`, `resolveHttpOptions`), `runWithRequestSignal` retire la clé au lieu d'y stocker `undefined`, `SearchParams` déclare `| undefined` sur ses clés optionnelles (forme inférée par Zod), `sessionIdGenerator` n'est plus passé explicitement en mode stateless. Un seul cast subsiste, documenté : `asTransport()` dans `transports/http.ts`, parce que le SDK 1.30 type `Transport.onclose` (`() => void`) et l'accesseur de `StreamableHTTPServerTransport` (`(() => void) | undefined`) de façon incompatible sous ce flag.
- **Dépendances : `pino-pretty` hors production, image Docker sur Node LTS, plancher SDK `^1.30.0`, TypeScript 7 exclu de Dependabot** ([#246](https://github.com/silamir/boondmanager-mcp-server/issues/246)). `pino-pretty` passe en `devDependencies` — il ne sert qu'à l'affichage lisible d'un shell de dev, et le `.mcpb` comme l'image Docker sont construits en `--omit=dev` : `resolveLoggerConfig()` ne prend la branche pretty que si le module se résout (`isPrettyTransportAvailable()`), sinon JSON sur stderr (pino lèverait à la création du logger sur une cible de transport absente). Le `Dockerfile` passe de `node:26-alpine` (LTS seulement en octobre 2026) à **`node:24-alpine`** (LTS actif), politique documentée dans `README-docker.md`. `@modelcontextprotocol/sdk` exige `^1.30.0` : le code dépend de `ResourceTemplate`, de l'elicitation titrée et de la négociation 2025-11-25, absents de 1.29. `dependabot.yml` ignore les majeures de `typescript` tant que typescript-eslint n'accepte pas 7.x (PR #152, rouge depuis deux mois, fermée).
- **Règles ESLint typées, quatre flags `tsconfig`, seuils de couverture par dossier et par fichier** ([#245](https://github.com/silamir/boondmanager-mcp-server/issues/245)). (1) `eslint.config.js` passe de `recommended` à `recommendedTypeChecked` (`parserOptions.project` était déclaré sans être exploité) + `no-floating-promises` et `switch-exhaustiveness-check` ; `no-base-to-string` / `restrict-template-expressions` sont désactivées à dessein (rendre des `Record<string, unknown>` est le travail des formateurs), `prefer-promise-reject-errors` tolère `any` / `unknown` (`AbortSignal.reason`), et les tests relâchent `no-unsafe-*`, `unbound-method`, `require-await`, `no-unnecessary-type-assertion` (~700 signalements sur des mocks, aucun défaut). Les ~25 signalements dans `src/` sont corrigés : assertions de type inutiles retirées (`update-checker`, `download`, `crud-factory`, `resources`, `parameter-disclosure`, `server`, `prompts`), `async` sans `await` supprimés (`oauthContextAuth`, callbacks de prompts et de workflows), `any` éliminés (`schema-dialect`, en-tête `Origin` dans `http.ts`). (2) `tsconfig.json` active `noImplicitOverride`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `verbatimModuleSyntax` (0 erreur) ; `noUncheckedIndexedAccess` (25) et `exactOptionalPropertyTypes` (13) font l'objet de [#289](https://github.com/silamir/boondmanager-mcp-server/issues/289). (3) `vitest.config.ts` : seuils par glob (`src/tools/**`, `src/services/**`, `src/transports/**`) et `perFile` (80 % lignes / 65 % fonctions / 55 % branches) — le seuil global de 80 % masquait `tab-tools.ts` à 50 % et `projects.ts` à 55 %, dont les suites n'exécutaient jamais un handler. Tests de handlers ajoutés (nouveau `tab-tools.test.ts` ; `projects`, `contacts`, `products`, `absences`, `application`, `purchases`, `orders`, et les `build*Body` de `contracts`, `deliveries`, `provider-invoices`) : couverture 97 % de lignes, aucun fichier sous 80 %. Chiffres de CLAUDE.md mis à jour (89 fichiers, 1403 tests).
- **contracts, deliveries, payments, purchases, provider-invoices et timesheets passent par la factory CRUD** ([#238](https://github.com/silamir/boondmanager-mcp-server/issues/238)). Six domaines réécrivaient à la main ce que `crud-factory.ts` fournit : 11 casts `(body as …).data.relationships = …` alors que `buildJsonApiBody` accepte un argument `relationships`, 18 copies de `Array.isArray(response.data) ? …[0] : …`, des `create` sans `outputSchema` ni `structuredContent` et des `search` sans sortie structurée — contrairement au contrat *Structured Outputs* —, `boond_payments_search` et `boond_provider_invoices_search` appelant `apiRequest` directement (ni chunking par route, ni progression), et des schémas définis dans les fichiers d'outils. Les six domaines n'enregistrent plus que des appels à la factory (`registerSearchTool` / `registerGetTool` / `registerCreateTool` / `registerUpdateTool` / `registerDeleteTool`) avec leurs descriptions manuelles conservées en `overrides.description` là où elles portent le vocabulaire d'endpoint ; leurs schémas (`ContractCreateSchema`, `DeliveryCreateSchema`, `PaymentCreateSchema`, `PurchaseSearchSchema`, `PurchaseCreateSchema`, `ProviderInvoiceSearchSchema`, `ProviderInvoiceCreateSchema`) rejoignent `src/schemas/index.ts` ; les relations passent par `buildJsonApiBody(type, attrs, id, relationships)` dans une fonction `build*Body` exportée par domaine. La factory gagne `overrides.summaryFn` (résumé par ligne transmis au texte **et** à `structuredContent.items[].summary`, utilisé par `boond_timesheets_search`) ; `boond_timesheets_default` et `boond_resources_timesheets` restent hand-rolled (pas du CRUD). Résultat : `outputSchema` / `structuredContent` sur `boond_{deliveries,payments,provider_invoices,purchases,timesheets}_search` et sur les cinq `create` (+ `boond_timesheets_update`), chunking + progression sur `/payments` et `/provider-invoices`, −336 lignes nettes, aucun nom d'outil ne change (`TOOLS.md` : seuls des accents dans les titres). Les cinq recherches quittent la table des outils hand-rolled de `fields-projection.test.ts` (la factory transmet `fields` centralement, `crud-factory.test.ts`).
- **`boond-client.ts` découpé en modules par responsabilité, un seul chemin d'envoi HTTP** ([#239](https://github.com/silamir/boondmanager-mcp-server/issues/239)). Le fichier cumulait 1 446 lignes (auth, rate limiter, retries, trois helpers HTTP, formatage des erreurs, recherche, ~450 lignes de formatage) et son test 2 441. Il devient un barrel de ré-exports — les 38 fichiers d'outils, les transports, les ressources et les mocks de test (`vi.mock("../services/boond-client.js")`) n'ont pas bougé — au-dessus de `services/http/{auth,errors,retry,rate-limit,transport,download}.ts`, `services/search.ts` et `services/format/{summary,html,list,detail,tab}.ts`, tests découpés en miroir. `apiRequest`, `apiDownload` et `apiUploadForm` avaient chacun leur copie de « URL + garde, bucket, auth, timeout, erreurs » et avaient divergé ; ils sont désormais des enveloppes minces sur un unique `send()`. Corrections de comportement qui en découlent, chacune testée : `apiUploadForm` signale un timeout avec l'endpoint et l'indice `BOOND_HTTP_TIMEOUT_MS` (il laissait passer un `TimeoutError` nu) et honore un 429 (`FormData` réémis tel quel) ; `apiDownload` rejoue un 5xx transitoire comme tout GET (il était mono-tentative) ; un 2xx dont le corps n'est pas du JSON nomme l'endpoint au lieu d'un `SyntaxError` sans contexte. Aucun changement d'API publique.

### Fixed

- **Retour de maintenance : trois corrections d'après l'API réelle** ([#311](https://github.com/silamir/boondmanager-mcp-server/issues/311)). (1) `GET /alerts` renvoie la **configuration** des indicateurs du tableau de bord (module, indicateur, `params.period` / `X` / `Y` / `perimeter`), pas des occurrences : `boond_alerts_search`, `boond://alerts/me` et `attention_du_jour` le disent désormais, le prompt enchaîne chaque indicateur vers la recherche correspondante avec ses seuils (`contractsEndedUpcoming` → `boond_contracts_search` `ending`, `resourcesProbationaryDateUpcoming` → `probationEnding`, `*WithNoValidation` → `boond_validations_search`, `actionsUpcoming` → `boond_actions_search`), et `alertSummary` rend `period=… X=[…] perimeter=…`. (2) BoondManager sert les CV `.docx` en `application/msword` : `boond_documents_get` les renvoyait en base64 (4,5 Mo) au lieu du texte ; la détection DOCX accepte l'extension `.docx` ou la signature zip sur un mime Word / octet-stream. (3) Le `filename` de `Content-Disposition` arrive en UTF-8 lu comme Latin-1 (« FreÌdeÌric ») : re-décodé et normalisé NFC. Vérifié en live le même jour : smoke test 39/39, `boond_contracts_search`, `boond_resources_contracts`, `boond_find` (nom et e-mail), `boond_absences_default` (7 types), `boond_rights_get`, `boond_tasks_get`, `boond_flags_attached`, les quatre `*_default`, l'extraction PDF (8 pages) et DOCX ; `PUT /contracts|deliveries|payments|provider-invoices|validations|groupments/0` répondent 404 (route acceptée, pas 405) ; `GET /tasks` 404 (pas de collection).
- **Hygiène : compteurs du catalogue vérifiés par test, `.crm-cleaning-tmp/` ignoré, tickets fermés sans implémentation requalifiés** ([#264](https://github.com/silamir/boondmanager-mcp-server/issues/264)). Les chiffres « N tools, M prompts, K resources » de CLAUDE.md et README.md étaient écrits à la main et périmaient à chaque ajout ; `src/catalogue-counts.test.ts` les lit dans les deux documents et les compare à ce qu'un vrai client obtient de `tools/list`, `prompts/list`, `resources/list` et `resources/templates/list` (et le nombre de domaines à `TOOL_REGISTRARS`). Le compteur de tests, que rien ne vérifiait, est retiré de CLAUDE.md et le test interdit son retour. `.gitignore` couvre désormais `.crm-cleaning-tmp/` et `*-tmp/` (un `git add -A` avait embarqué des extractions CRM dans une PR). Côté tickets : #181 (images en contenu `image`) est repris par #263, #180 (prompt `ingest_communication`) et #170 (veille 2026-07-28) sont rouverts, #169 (MCP Apps) reste fermé avec un commentaire qui le dit.
- **Plus aucune description d'outil ne paraphrase son schéma dans un bloc `Args:`** ([#241](https://github.com/silamir/boondmanager-mcp-server/issues/241)). Le contrat de description interdit ces blocs (le client reçoit déjà le JSON Schema avec ses `.describe()`), mais le test ne couvrait que les gabarits de la factory : 17 descriptions manuelles en contenaient encore (`boond_actions_*` ×3, `boond_timesheets_*` ×2, `boond_resources_timesheets`, `boond_expenses_*` ×2, `boond_positionings_*` ×2, `boond_orders_search`, `boond_deliveries_search`, `boond_absences_search`, `boond_purchases_search`, `boond_notifications_search`, `boond_validations_search`, `boond_application_dictionary`), et le schéma de `boond_application_dictionary` proposait encore la forme `states/resources` (slash) que sa propre description déclarait invalide. Les blocs sont retirés ; l'information non déductible du schéma passe en phrase de comportement (exactement une entité de rattachement sur `boond_actions_create`, conversion des filtres `*Id` en références `keywords`, `text` remplace sans ajouter sur `boond_actions_update`) et le catalogue des chemins usuels du dictionnaire est conservé comme tel. La règle est désormais vérifiée sur les descriptions **annoncées** (vrai client), donc sur 100 % du catalogue. `tools/list` : 374,4 → 372,1 KiB.
- **`state` retiré des écritures d'absences, typé en ID de dictionnaire sur factures, commandes et positionnements** ([#250](https://github.com/silamir/boondmanager-mcp-server/issues/250)). `boond_absences_create` / `_update` exposaient un `state` entier « 0 = en attente, 1 = validé » : sur `/absences-reports` l'état est une **chaîne du workflow de validation** (`waitingForValidation`, `validated`…, vérifié en lecture le 2026-09-25) que seul le workflow déplace — comme sur les notes de frais (#179) et les CRA (#249). Le champ est retiré et la description renvoie vers `boond_validations_search`. Sur `invoice`, `order` et `positioning`, `state` est bien un entier de `setting.state.*` : le champ passe de `z.number()` nu à `stateField` (résolution des libellés surchargés, description pointant vers `boond://dictionary/states/{invoices,orders,positionings}`) ; la RAML des positionnements documente `won` sur POST (rattachement à un projet), le chemin d'écriture factures / commandes n'a pas été éprouvé. Table de vérité dans `src/schemas/state-writability.test.ts`, avec la nature de la vérification par ligne.
- **`boond_timesheets_create` écrit enfin le bon modèle ; nouveaux `boond_timesheets_default` et `boond_timesheets_update`, prompt `saisir_cra`** ([#249](https://github.com/silamir/boondmanager-mcp-server/issues/249)). Le schéma de création envoyait `totalDays`, `totalHours`, `state`, `note` au niveau du rapport — un vocabulaire de ligne dans un slot de rapport, absent de `models.timesreport`, comme `boond_expenses_create` avant #179. Un CRA est un conteneur mensuel par ressource (`term` + `resource`) dont les lignes sont `regularTimes[]` / `exceptionalTimes[]` : `{ startDate, duration, workUnitType.reference, project, delivery, batch }` (forme relue sur `GET /times-reports/{id}`, `models.time` du dictionnaire et `plannedTimes` de `/times-reports/default`). `state` est une chaîne du workflow de validation, retirée des schémas. `boond_timesheets_default(resourceId, term)` rend les **types d'unité d'œuvre autorisés** — publiés uniquement sur la ressource incluse (`workUnitTypesAllowed`) de `GET /times-reports/default`, ni dans le dictionnaire ni sur `/agencies/{id}` —, les couples projet/prestation imputables, le planning prévu agrégé et les absences déjà posées, sans dumper la réponse brute. `boond_timesheets_update` (PUT) avec l'avertissement « `regularTimes` remplace tout le tableau ». Prompt `saisir_cra` : référentiels → CRA existant ? → récapitulatif validé par l'utilisateur → create/update. **Limite** : modèle établi en lecture sur le tenant de production, l'écriture n'a pas été éprouvée (points *unverified* listés dans CLAUDE.md → *Timesheets*). Catalogue : 185 outils (2 outils + le miroir `boond_workflow_saisir_cra`), 13 prompts.
- **`companyId` / `projectId` / `resourceId` étaient ignorés en silence par l'API sur invoices, orders, deliveries, actions, purchases, expenses, payments** ([#247](https://github.com/silamir/boondmanager-mcp-server/issues/247)). Ces outils transmettaient les filtres tels quels alors qu'aucune route de liste BoondManager n'a de paramètre `companyId` : un paramètre inconnu est ignoré et la liste **non filtrée** revenait, présentée comme filtrée (« les factures de X » = toutes les factures ; `factures_a_relancer` en dépendait). Vérifié sur l'API le 2026-09-25 : `GET /invoices?companyId=6221` → 29 893 lignes (identique à sans filtre), `keywords=CSOC6221` → 2 ; même constat sur `/orders`, `/deliveries-groupments`, `/purchases`, `/actions`, `/expenses`, `/payments` (`projectId` → `PRJ<id>`, `resourceId` → `COMP<id>` idem). Nouveau `src/tools/linked-entity-filters.ts::toKeywordReferences()` : tout filtre `*Id` d'un schéma de recherche est converti en référence `keywords` (`CSOC`, `PRJ`, `COMP`, `CAND`, `CCON`, `AO`, `ACH`, `BDC`, `FACT`, `MIS`, `PROD`, `CTR`) — appliqué dans la factory (`orders`, `expenses`) et dans chaque outil hand-rolled (`invoices`, `deliveries`, `actions`, `purchases`, `payments`, `provider-invoices`, `absences`, `positionings`, qui remplacent leurs conversions locales). `boond_payments_search` perd `invoiceId` (`/payments` ne connaît pas de référence `FACT`). `boond_advantages_search` visait `GET /advantages`, qui n'existe pas (page 403 du WAF, RAML POST seulement) : il liste désormais `GET /resources/{id}/advantages` avec `resourceId` obligatoire et `advantageTypes` optionnel. Test table-driven : pour chaque outil de recherche et chaque champ `*Id`, la requête réellement envoyée porte la référence dans `keywords` et aucun paramètre brut.
- **Les prompts injectent les dates ISO côté serveur ; `recap_hebdo` couvre enfin les CRA et cesse le N+1 sur les absences ; `factures_a_relancer` pagine et lit le dictionnaire en ressource** ([#260](https://github.com/silamir/boondmanager-mcp-server/issues/260)). `recap_hebdo`, `synthese_equipe`, `fin_de_mission` et `factures_a_relancer` laissaient au modèle le calcul des bornes (« cette semaine », « aujourd'hui (D) → D+H », « antérieure à aujourd'hui ») — il se trompait régulièrement de lundi ou de fin de mois. Nouveau `src/prompts/periods.ts` : « cette semaine / semaine dernière / prochaine », « ce mois / mois dernier / prochain », `YYYY-MM`, `YYYY-Www`, « avril 2026 », `YYYY-MM-DD..YYYY-MM-DD` → `startDate` / `endDate` / `startMonth` / `endMonth` littéraux dans le runbook (bornes testées : lundi, dimanche, changement d'année, année bissextile) ; une formulation inconnue est conservée avec la date du jour en ancre. `recap_hebdo` annonçait les CRA sans étape CRA et appelait `boond_resources_absences_reports` **par membre** : désormais un seul `boond_absences_search` et un seul `boond_timesheets_search` sur les mois de la semaine (domaines `absences` et `timesheets` ajoutés au prompt **et au profil `sales`**, seul profil qui l'expose, sinon il aurait été coupé — `sales` passe de 96 à 105 outils). `factures_a_relancer` lit `boond://dictionary/states/invoices` au lieu d'appeler l'outil, filtre sur `period: "expectedPayment"` + `endDate` = aujourd'hui, et pagine jusqu'au bout. Les arguments `manager_id` / `resource_id` / `society_id` / `opportunity_id` / `agency_id` / `project_id` de tous les prompts proposent une complétion (`completions/complete`) : recherche de l'entité sur le préfixe saisi, libellés en retour (les arguments acceptent un libellé). `top_n`, `seuil_mois`, `horizon_jours` disent qu'ils attendent un entier.
- **Un token OAuth expiré redéclenche l'autorisation, et le message ne cite plus un CLI disparu** ([#234](https://github.com/silamir/boondmanager-mcp-server/issues/234)). En HTTP OAuth, un token expiré n'était détecté que quand BoondManager répondait 401 *à l'intérieur* d'un `tools/call` : erreur texte, pas de `401` HTTP, donc le client ne relançait jamais le flux d'autorisation et l'utilisateur voyait « erreur d'authentification » à chaque appel ; le message invitait de surcroît à relancer `boondmanager-mcp-oauth-login`, qui n'est plus livré. (1) L'indice du 401 dépend désormais du transport : « ré-autoriser le connecteur » sous OAuth, credentials env sinon. (2) Nouvelle option `MCP_HTTP_VALIDATE_TOKEN=true` : le transport valide chaque Bearer par `GET /application/current-user` (cache par `sha256(token)` pendant `MCP_HTTP_TOKEN_VALIDATION_TTL_MS`, 60 s, verdicts positifs et négatifs, LRU 500) et répond `401` + `WWW-Authenticate: Bearer realm=…, resource_metadata=…, error="invalid_token"` (RFC 6750) — ce qu'un client conforme transforme en nouvelle autorisation. BoondManager injoignable → fail open, rien n'est mis en cache. Désactivée par défaut (un appel BoondManager par token et par minute). (3) `apiRequest` / `apiDownload` / `apiUploadForm` lèvent une `BoondApiError` typée (`status`, `method`, `path`), message inchangé. Pourquoi pas d'erreur de protocole `-32001` sans l'option : le SDK convertit toute erreur levée dans un handler d'outil en résultat `isError`, un `tools/call` ne peut donc pas produire de `401` que le client verrait.
- **Le message d'auto-correction du plafond de page est garanti sur tous les outils paginés** ([#240](https://github.com/silamir/boondmanager-mcp-server/issues/240)). Une dizaine de schémas de recherche (`actions`, `timesheets`, `invoices`, `orders`, `deliveries`, `absences`, `expenses`, `positionings`, `payments`, `advantages`, `validations`, `notifications`, `purchases`, `provider-invoices`) déclaraient leur propre `page` sans le message explicatif de `pageField` : `page: 500` y répondait « expected number to be <=100 » au lieu de l'invitation à affiner les filtres (`MAX_SEARCH_PAGE`), contrairement à ce que documentait CLAUDE.md. `src/schemas/index.ts` expose désormais des formes partagées composées par spread — `perimeterShape` (six filtres de périmètre, copiés six fois jusqu'ici), `paginationShape` / `sortedPaginationShape` (`page`/`pageSize`/`fields` ± `sort`/`order`, ~16 copies), `shieldsField` (5 copies), `peopleKeywordsTypeEnum` (enum dupliqué resources/candidats). Aucun nom de clé ne change (contrat API BoondManager inchangé) ; ~90 lignes en moins. Un test appelle, via un vrai client, chaque outil déclarant `page` avec `MAX_SEARCH_PAGE + 1` et échoue par nom d'outil sur tout refus qui ne s'explique pas.
- **Un seul lecteur de variables d'environnement** ([#242](https://github.com/silamir/boondmanager-mcp-server/issues/242)). Six lecteurs coexistaient (`index.ts`, `transports/http.ts`, `services/oauth.ts`, `services/boond-client.ts`, `config/access-policy.ts`, `config/dictionary-overrides.ts`) et un seul rejetait les valeurs **blanches** : `MCP_HTTP_PATH=" "` devenait le chemin de l'endpoint, `BOOND_OAUTH_AUTHORIZATION_SERVER=" "` cassait le document de découverte OAuth, et `BOOND_DICTIONARY_TTL_MS` / `BOOND_DISABLE_UPDATE_CHECK` lisaient `process.env` sans aucune garde ; `BOOND_HTTP_STATIC_AUTH` était parsé deux fois. Nouveau module `src/config/env.ts` (`readString`, `readBool`, `readPositiveInt`, `readCsv`, `readUrl`) appliquant partout la règle « `""`, blanc, `${…}` non substitué = non configuré » — celle qu'imposent les formulaires MCPB / plugin Claude Code, qui remplissent toutes les variables même non renseignées. Les booléens acceptent désormais uniformément `1/true/yes/on` et `0/false/no/off` ; une URL présente mais malformée (`BOOND_BASE_URL`, `MCP_HTTP_PUBLIC_URL`, `BOOND_OAUTH_AUTHORIZATION_SERVER`) arrête le démarrage avec le nom de la variable au lieu d'une erreur `fetch` opaque ou d'une découverte OAuth cassée. Test table-driven sur les 48 variables documentées.
- **Arrêt propre du transport HTTP et timeouts serveur alignés sur les load balancers** ([#237](https://github.com/silamir/boondmanager-mcp-server/issues/237)). (1) Un second `SIGTERM` rappelait `close()` sur un serveur déjà fermé (rejet non géré `ERR_SERVER_NOT_RUNNING`) et rien ne bornait un arrêt bloqué par un flux SSE ouvert — Kubernetes finissait par `SIGKILL`. `handle.close()` est désormais idempotent (même promesse renvoyée), ferme les connexions oisives immédiatement — en répétant `closeIdleConnections()` toutes les 100 ms, car Node ne le fait qu'une fois et rate un socket encore en train de drainer un corps — et détruit celles encore ouvertes après `MCP_HTTP_SHUTDOWN_TIMEOUT_MS` (défaut 10 s) ; le gestionnaire de signal de `src/index.ts` ignore le second signal et force `process.exit(1)` 2 s après ce délai. (2) `createServer()` ne fixait ni `keepAliveTimeout`, ni `headersTimeout`, ni `requestTimeout` : le keep-alive par défaut de Node (5 s) est **inférieur** au timeout d'inactivité des load balancers usuels (60 s AWS ALB, 75 s nginx), d'où des `502` intermittents quand le LB réutilisait une connexion que Node venait de fermer. Défauts `65 s` / `66 s` / `5 min`, surchargeables par `MCP_HTTP_KEEP_ALIVE_TIMEOUT_MS`, `MCP_HTTP_HEADERS_TIMEOUT_MS`, `MCP_HTTP_REQUEST_TIMEOUT_MS` ; un `headersTimeout` ≤ keep-alive est relevé à keep-alive + 1 s avec un avertissement. (3) Le callback de `createServer` est synchrone et enveloppe le handler async (`void handle(req, res).catch(…)`), plus de promesse orpheline. Test end-to-end : `dist/index.js` lancé en HTTP, connexion laissée ouverte, double `SIGTERM` → sortie `0` dans le délai de grâce.
- **Le plafond `MAX_DOCUMENT_BYTES` s'applique pendant le téléchargement, plus après** ([#235](https://github.com/silamir/boondmanager-mcp-server/issues/235)). `apiDownload` lisait le corps entier puis `boond_documents_get` comparait la taille au plafond de 5 Mio : un document de 200 Mo était intégralement téléchargé et tenu en mémoire avant d'être refusé, borné par le seul timeout de 30 s — en HTTP multi-utilisateurs, quelques appels concurrents suffisaient à faire grimper la mémoire du processus. `apiDownload` prend désormais `{ maxBytes }` : un `Content-Length` supérieur est refusé **avant** de lire le corps ; sans `Content-Length` (ou s'il ment), le flux est annulé (`reader.cancel()`) dès que le cumul dépasse le plafond. Les deux cas lèvent `DownloadTooLargeError` (taille annoncée ou « plus de N Mo »), que l'outil renvoie en erreur immédiate. Le chemin streaming devient l'unique chemin de lecture — la progression n'est plus qu'un observateur dessus, toujours émise uniquement avec un `progressToken` et un `Content-Length`.
- **`boond_timesheets_search` et `boond_resources_timesheets` passent par le formateur de liste commun** ([#243](https://github.com/silamir/boondmanager-mcp-server/issues/243)). Leur formateur privé coupait au caractère, sans compteur — un CRA à moitié affiché ressemblait à un CRA complet — et plantait sur `data: null`, la réponse de l'API sur un mois sans CRA. `formatListResponse` accepte désormais une fonction de résumé par ligne (`timesheetSummary` : mois, période, statut, totaux) et traite un `data` nul comme une page vide ; les deux outils héritent de la troncature sur frontière de ligne, du bandeau `[Résultats tronqués : n/total …]` et de la projection `fields`, qui n'existait pas sur `boond_timesheets_search` (seule exception du catalogue, levée). Au passage, `formatTabResponse` appelle `projectEntity` au lieu d'en recopier le corps.
- **Plus aucune description ne cite un outil fantôme** ([#229](https://github.com/silamir/boondmanager-mcp-server/issues/229)). `boond_contracts_create` et `boond_contracts_get` envoyaient le modèle vers `boond_contracts_search`, qui n'a jamais existé (le domaine n'a que `get` et `create`) : l'appel échouait et la vérification de doublon demandée par la description était abandonnée. Les deux pointent désormais vers `boond_resources_administrative`, dont la relation `contracts` liste les contrats d'une ressource. Au passage : `typeOf` est typé entier (ID de `setting.typeOf.contract`, vérifié sur l'API — `0` = CDI, `1` = CDD…) au lieu d'une chaîne « CDI, CDD… » que l'API refuse, et `boond_contracts_create` renvoie bien le `structuredContent.id` qu'il promettait (`outputSchema` aligné sur la factory). `boond_purchases_delete` citait `boond_purchases_update`, inexistant ; `boond_payments_search` décrivait des paramètres qui ne correspondaient pas au schéma (bloc `Args:` remplacé par la description composée). Un test parcourt, via un vrai client, chaque `boond_*` cité dans les descriptions et schémas d'outils, les descriptions et runbooks de prompts, les ressources et les instructions serveur, et échoue sur toute référence qui ne désigne pas un outil enregistré (les familles `boond_reporting_*` doivent correspondre à au moins un outil).
- **`404 Session not found` sur un `Mcp-Session-Id` inconnu ou expiré** ([#233](https://github.com/silamir/boondmanager-mcp-server/issues/233)). Après le balayage TTL, une requête portant l'identifiant d'une session fermée recevait `400 Missing or invalid session ID` : un client conforme lit un 400 comme une requête malformée et abandonne, alors que la spec Streamable HTTP (et le SDK) réservent le **404** à « session disparue, ré-initialise ». Le passage à `404` / `-32001` pour toute méthode (POST, GET, DELETE) hors `initialize` a été livré avec #232 ; ce ticket ajoute le test end-to-end sur une session réellement expirée par le sweep et fixe que le `400` reste réservé à la requête qui ne nomme aucune session et n'est pas un `initialize`.
- **Tous les identifiants d'entrée sont validés numériques (`EntityIdSchema`)** ([#228](https://github.com/silamir/boondmanager-mcp-server/issues/228)). Quinze champs `id` d'update/get (`*UpdateSchema.id`, `TimesheetGetSchema.id`, `ResourceTimesheetSchema.resourceId`, `PositioningUpdateSchema.id`, dossier technique, références…) et les `*Id` des outils hand-rolled (`purchases`, `provider-invoices`, `contracts`, `deliveries`, `payments`, `timesheets`, `expenses`, `positionings`, `actions`, `opportunities`) étaient validés en `z.string()` alors qu'ils sont interpolés tels quels dans le chemin d'API, un préfixe `keywords` ou une relation JSON:API. `assertSafeApiPath` autorisant `/`, `id: "5/information"` produisait `PUT /candidates/5/information` — même classe de trou que celle fermée sur les documents (#186) et les templates de ressources. Une seule règle désormais : tout `id` / `*Id` est `EntityIdSchema` (`/^\d+$/`), à l'exception documentée de `boond_documents_get`. Un test générique (`src/tools/id-schemas.test.ts`) parcourt tous les `inputSchema` annoncés via un vrai client et échoue, outil par outil, sur tout identifiant sans motif numérique.
- **La limite de 1 MiB sur le corps des requêtes HTTP s'applique aux trois chemins** ([#227](https://github.com/silamir/boondmanager-mcp-server/issues/227)). `readJsonBody()` (plafond en streaming) n'était appelé que sur le chemin `initialize` en mode stateful ; les chemins stateless et « session existante » passaient la requête brute au SDK, qui lit sans plafond. Seul le pré-contrôle `Content-Length` subsistait, et un corps en transfert *chunked* (sans `Content-Length`, ce que produit aussi un reverse proxy qui ré-encode) le contournait. Tout POST est désormais lu une seule fois sous le plafond et transmis pré-parsé au SDK ; dépassement → `413` avec `Connection: close`, corps JSON invalide → `400` / `-32700`. Tests end-to-end avec corps chunked > 1 MiB en stateless et sur session ouverte (la session reste utilisable), corps chunked valide → 200.
- **Cache du dictionnaire partitionné par tenant et par langue en mode HTTP OAuth** ([#226](https://github.com/silamir/boondmanager-mcp-server/issues/226)). `src/services/dictionary.ts` gardait **un seul** cache et **une seule** promesse en vol par processus. En transport HTTP OAuth, chaque requête porte le token d'un utilisateur — potentiellement d'un autre tenant BoondManager — et le transport ne vérifie que la *présence* du Bearer : une fois le cache rempli par le premier appelant, tous les suivants recevaient **son** dictionnaire (états, agences, pôles, types personnalisés) sans appel Boond. Second défaut : la déduplication des appels concurrents ignorait la langue, une demande `en` pouvait recevoir le payload `fr` en cours de chargement. Le cache est désormais indexé par `sha256(token) + langue` (identité constante `env` en stdio / static auth, comportement mono-utilisateur inchangé), avec une promesse en vol par clé et une éviction LRU bornée à 50 entrées.
- **Les logs partent sur stderr — stdout est réservé au flux JSON-RPC en mode stdio** ([#225](https://github.com/silamir/boondmanager-mcp-server/issues/225)). Le logger pino était créé sans destination explicite, donc sur **fd 1**, et le transport pino-pretty faisait de même. En transport stdio, stdout est le canal du protocole : la ligne « Access policy active » (tout utilisateur avec `BOOND_MCP_PROFILE` / `BOOND_MCP_READ_ONLY`), l'avis de mise à jour et les avertissements de `dictionary-overrides` s'intercalaient entre deux messages MCP, d'où des déconnexions inexpliquées dans Claude Desktop / Claude Code. Les deux formats (`json` et pretty) écrivent désormais sur **stderr, sur les deux transports** — Claude Desktop capture stderr dans son visualiseur de logs, les messages restent donc visibles. Un test d'intégration lance `dist/index.js` en sous-processus avec une politique d'accès invalide, envoie `initialize` et vérifie que chaque ligne de stdout est un JSON-RPC valide.

## [2.16.0] - 2026-09-25

Le projet passe sous la bannière **[Silamir](https://www.silamir.com)** : le dépôt a été transféré de `fauguste/boondmanager-mcp-server` vers `silamir/boondmanager-mcp-server`. **Aucun changement de code serveur** — le catalogue (182 outils, 12 prompts, 22 ressources, 6 templates), les schémas annoncés et le comportement d'exécution sont identiques à la 2.15.2. Ce qui change relève de l'identité et de la distribution.

**Le nom du package npm est inchangé** (`boondmanager-mcp-server`) : tous les pins `npx`, les boutons d'installation 1-clic (Cursor, VS Code), le `.mcp.json` du plugin Claude Code et les configurations existantes continuent de fonctionner sans rien modifier.

### Changed

- **Identifiants indexés sur le propriétaire du dépôt.** GitHub sert des redirections permanentes depuis l'ancien chemin, mais trois canaux sont indexés sur le *owner* et ne redirigent pas : les URLs `github.com` / `raw.githubusercontent.com` sont repointées, les images de conteneur passent à `ghcr.io/silamir/boondmanager-mcp-server`, et le plugin Claude Code s'installe désormais avec `/plugin marketplace add silamir/boondmanager-mcp-server`.
- **Nouvelle entrée au MCP Registry : `io.github.silamir/boondmanager-mcp-server`.** Le namespace `io.github.<owner>` est vérifié par OIDC contre le propriétaire du dépôt, il n'existe donc pas de renommage : cette version crée une **nouvelle entrée**, et l'ancienne (`io.github.fauguste/...`) reste figée en 2.15.2 puis sera dépréciée. Un client qui référence l'ancien identifiant doit basculer sur le nouveau ; celui qui installe via npm n'a rien à faire.
- **Copyright et licence.** `LICENSE` et `NOTICE` portent désormais « Copyright 2025-2026 Silamir ». La licence reste **Apache-2.0**, inchangée, et la paternité d'origine est créditée dans `NOTICE`. Les champs author/owner de `package.json`, `manifest.json`, `marketplace.json` et du `plugin.json` généré désignent Silamir.
- **Icône du serveur.** `icon.png` devient la marque Silamir (blanc sur le bleu `#1959FF`). Elle remplace le logo BoondManager, qui était la marque d'un tiers employée par un connecteur tiers ; l'icône attribue maintenant correctement l'éditeur du serveur. Elle est visible dans Claude Desktop et sur la fiche du MCP Registry.
- **Mention de non-affiliation.** `NOTICE` et le README précisent que BoondManager est une marque de BoondManager SAS et que ce projet est un client indépendant et non officiel de son API publique.

### Notes de distribution

- **Docker Hub reste publié sous `fauguste/boondmanager-mcp-server`** : il n'existe pas encore d'organisation Silamir sur ce registre. C'est le seul endroit où les deux espaces de noms divergent légitimement, d'où les badges README pointant vers deux propriétaires différents.
- **Les fiches Glama, Smithery et LobeHub** conservent leur ancien slug jusqu'au prochain ré-indexage de ces services, qu'ils déclenchent eux-mêmes. Les modifier par avance produirait des liens morts ; `docs/distribution.md` documente les slugs attendus et le moment de les vérifier.
- **Les images publiées avant le transfert restent sur `ghcr.io/fauguste/...`** et ne sont pas redirigées — les références correspondantes dans les entrées antérieures de ce changelog sont donc exactes et laissées telles quelles.

## [2.15.2] - 2026-09-20

Correction du **pipeline de release** ; aucun changement de code serveur depuis la 2.15.1 (catalogue, schémas et comportement identiques). Cette version existe parce que la 2.15.1 n'a pas pu être publiée entièrement et qu'elle n'était pas rejouable — deux défauts distincts, tous deux corrigés ici.

### Fixed

- **La soumission au MCP Registry courait après la propagation npm.** Le registre revalide `packages[0].version` contre npm avant d'accepter la soumission, et la réplique de lecture de npm accuse un retard de quelques minutes sur son propre `publish`. La 2.15.1 a perdu la course : `NPM package 'boondmanager-mcp-server' exists, but version '2.15.1' was not found (status: 404)`. La course était **latente depuis toujours**, masquée par le défaut même que corrigeait la 2.15.1 : `packages[0].version` était une copie à la main figée sur une version *ancienne et depuis longtemps propagée*, donc le registre validait une version que l'on ne publiait pas. Épingler correctement ce champ est ce qui a rendu le défaut d'ordonnancement atteignable. Le workflow attend désormais que la version publiée soit réellement lisible sur npm (30 × 20 s) avant de soumettre.
- **Un échec du registre emportait les images de conteneur.** GHCR et Docker Hub sont enchaînés après la soumission au registre alors qu'ils n'en dépendent en rien ; sur la 2.15.1 ils ont été sautés. Les deux étapes du registre échouent maintenant en douceur et leur échec est **relevé après** la construction des images — c'est l'entrée du registre, et elle seule, qui peut être resoumise isolément. `continue-on-error` plutôt qu'`if: always()` sur les étapes d'image : un `always()` aurait aussi publié des images après un échec des **tests**.
- **`npm publish` rendait la release non rejouable.** Le workflow est un job unique : `gh run rerun --failed` le relance depuis le début, et npm refuse une seconde publication de la même version (`You cannot publish over the previously published versions`). Un échec tardif laissait donc la release à moitié faite, sans autre issue qu'un nouveau tag — exactement ce qui s'est produit. L'étape saute désormais une version déjà présente sur npm, ce qui ne coûte rien (npm l'aurait refusée) et fait du re-run le remède évident.

> **Note sur la 2.15.1** : elle est bien publiée sur **npm** et en **GitHub Release** (bundle `.mcpb` inclus), mais n'a ni image de conteneur ni entrée au MCP Registry. La 2.15.2 lui est identique côté serveur et la remplace sur tous les canaux.

## [2.15.1] - 2026-09-20

Version de correction de **distribution** : aucun changement de code d'exécution, aucun schéma annoncé ne bouge, le catalogue est inchangé (182 outils, 12 prompts, 22 ressources, 6 templates). Un client déjà connecté ne verra aucune différence. Déclenchée par l'[issue #217](https://github.com/fauguste/boondmanager-mcp-server/issues/217), dont le défaut serveur — le `$schema` draft-07 sur les schémas annoncés — était déjà corrigé depuis la **2.12.2** : ce qui restait à corriger, c'était la possibilité d'installer une version plus ancienne que celle annoncée, et l'absence de tout point de documentation où reconnaître le symptôme.

### Fixed

- **`server.json.packages[0].version` était figé à `2.14.0`** alors que tout le reste du dépôt annonçait `2.15.0`. C'est le champ qu'un client du MCP Registry installe réellement : la version *affichée* était juste, la version *installée* avait un patch de retard. Le contrôle de cohérence de version en CI couvrait `server.json.version` mais aucune des entrées sous `packages[]` — il vérifie désormais les deux (le pin npm et le `vX.Y.Z` de l'URL `.mcpb`), donc cette copie ne peut plus se fossiliser en silence. Même classe de défaut que le pin npm du plugin Claude Code, et même raison de la garder sous test : rien dans l'interface ne dit qu'une version épinglée n'est pas la version annoncée.

### Added

- **Test : les schémas annoncés compilent aussi sous un validateur draft-07** (`schema-dialect.test.ts`, 182 outils, vrai client). Le pendant 2020-12 existait depuis la 2.12.2 ; celui-ci manquait, alors que c'est *l'autre moitié* de la justification de `installSchemaDialectCompat` — ne déclarer aucun dialecte n'est correct que tant que le catalogue n'emploie aucun mot-clé spécifique à un dialecte (`items` tuple vs `prefixItems`, `dependencies` vs `dependentRequired`, `$recursiveRef`). Sans ce test, l'apparition d'un tel mot-clé ferait de « ne rien déclarer » un mensonge silencieux au lieu d'un choix neutre. Ajv 8 (dialecte par défaut : draft-07) est de surcroît le client du SDK MCP lui-même, donc ce pair n'a rien d'hypothétique.

### Documentation

- **Nouvelle section `Dépannage` dans `README.md`** pour le symptôme de l'[issue #217](https://github.com/fauguste/boondmanager-mcp-server/issues/217) : « JSON Schema declares an unsupported dialect (draft-07) » sur les seuls outils `*_search`. Le défaut serveur est corrigé depuis la **2.12.2** ; la section explique pourquoi la dissymétrie (recherches cassées, fiches et dictionnaires intacts) identifie à elle seule un binaire antérieur à cette version, pourquoi **redémarrer le connecteur ne corrige rien** (un redémarrage relance le binaire installé, il ne le met pas à jour), comment lire la version réellement chargée, et la marche à suivre par canal d'installation (`.mcpb`, plugin Claude Code, `npx`, Docker).

## [2.15.0] - 2026-09-10

### Changed

- **Contrat de description des outils** — les 182 descriptions annoncées énoncent désormais quatre choses, dans cet ordre : le **but** (verbe + ressource + portée, une phrase), la **guidance d'usage** (`Quand :` / `Plutôt que :`, nommant un outil frère réel), le **comportement** non déductible du schéma, et `Returns :`. Aucun schéma, aucun nom d'outil et aucune annotation ne change : un client déjà connecté voit le même catalogue, mieux décrit. Motivation : le catalogue compte ~45 outils qui prennent un simple `id` et renvoient « quelques champs d'une entité », et l'état mesuré avant ce changement était **181 outils sur 182 sans aucune indication de l'outil à préférer**, une médiane de description de 170 caractères et 30 outils sous 75 — `boond_actions_get` valait *« Récupère les détails d'une action par son ID. »*, soit la paraphrase de son propre nom.
- **Nouveau `src/tools/description-builders.ts`** : `composeDescription()` plus les cinq gabarits CRUD et `tabDescription()`. ~145 outils en héritent, ce qui aligne d'un coup la formulation des outils frères — c'est précisément ce qui permet à un modèle de les distinguer.
- **Nouveau `src/tools/tab-tools.ts`** : les 42 outils d'onglet passent par un unique `registerTabTools()` au lieu de six boucles identiques (et six copies de l'interface `TabDefinition`) dans `candidates.ts`, `resources.ts`, `contacts.ts`, `companies.ts`, `opportunities.ts` et `projects.ts`. Une `TabDefinition` ne porte plus que `{ name, tab, title, subject, content?, returns }`.
- **Les blocs `Args:` qui paraphrasaient le schéma ont été retirés** des gabarits. Le client a déjà reçu le JSON Schema avec ses propriétés `.describe()`-ées ; le redire coûte des octets et n'apprend rien.
- **`tools/list` passe de 292 à 359 KiB** (+23 %). Compromis assumé : les descriptions sont ce qu'un modèle lit pour choisir un outil, et 48 KiB réparties sur 182 outils ne suffisaient pas à choisir juste. Les leviers de réduction existants restent disponibles (`BOOND_MCP_PROFILE`, `BOOND_MCP_DOMAINS`, `BOOND_MCP_ICONS=0` qui retire 40 KiB).
- **`hono` 4.12.34 → 4.13.7** (dépendance transitive, lockfile uniquement). Aucun code du serveur ne l'importe : elle arrive via l'outillage et n'est pas dans le chemin d'exécution du transport HTTP, qui utilise le `http` de Node et le `StreamableHTTPServerTransport` du SDK.

### Fixed

- **Chiffres de pagination faux dans 11 domaines.** Le gabarit de recherche par défaut de `crud-factory.ts` annonçait `pageSize (défaut: 20, max: 100)` alors que le schéma impose `DEFAULT_PAGE_SIZE`/`MAX_PAGE_SIZE`, soit **30 et 500**. Une description qui contredit son propre schéma est pire qu'une description absente : un modèle qui la croit plafonne ses pages à 100 et croit son `pageSize: 500` refusé. Touchait `accounts`, `agencies`, `business-units`, `calendars`, `flags`, `poles`, `products`, `roles`, `threads`, `todolists`, `webhooks`. Les textes interpolent maintenant `constants.ts`, un test signale tout littéral divergent, et un second test prouve que ce garde-fou attrape bien la chaîne historique — sans quoi il pourrait passer à vide.
- **Quatre routes de référence ignorent `maxResults`, et le disent maintenant.** Vérifié contre l'API réelle le 2026-09-09 : `GET /poles?maxResults=2` renvoie ses **73** lignes, `/agencies` ses **11**, `/calendars` **249**, `/webhooks` **3**. Le serveur transmet bien le paramètre — c'est BoondManager qui l'écarte sur ces routes. `pageSize` et `page` y sont donc inertes, et leur annoncer « `pageSize` 1–500, `page` 1–100 » reproduisait exactement le défaut corrigé plus haut : une description qui promet un comportement que l'endpoint n'a pas. Ces outils sont listés dans `TOOLS_IGNORING_PAGINATION` (`constants.ts`) et reçoivent la phrase inverse. Sans conséquence opérationnelle — ce sont de petites tables, ~18 Ko de résultat au plus, loin de `CHARACTER_LIMIT`. `/business-units`, `/products`, `/threads` et `/todolists` renvoyaient 0 ligne sur le tenant sondé : comportement inconnu, donc volontairement absents de la liste plutôt que devinés.
- **`fields` et la pagination sont désormais divulgués partout où le schéma les accepte** (32 et 38 outils). Les deux portent une sémantique qu'un JSON Schema ne peut pas exprimer : `fields` est appliqué **côté serveur MCP** et n'est jamais transmis à l'API BoondManager, et le plafond de page **refuse** la requête au lieu de la ramener au maximum. C'était l'unique défaut réel de `boond_poles_search` et `boond_accounts_search`, les deux outils les plus mal décrits du catalogue.

### Added

- **`src/tools/parameter-disclosure.ts` et `src/tools/usage-guidance.ts`**, appliqués par le Proxy `registerTool` de `registration-decorators.ts` — même mécanisme et même raison que les corrections de filtres : une règle qu'il faut se rappeler dans 38 fichiers est une règle qui se périme. Ajouter un outil de recherche divulgue maintenant `fields` que son auteur y ait pensé ou non.
- **Plancher de longueur de description** (250 caractères) en plus du plafond, porté de 2000 à 2400. Le plancher est la moitié utile : c'est lui qui empêche un nouveau domaine de livrer un énième stub de 50 caractères. Le plafond a été relevé parce que `boond_resources_search` — le vocabulaire de filtres le plus large du catalogue — atteint 2149 avec les deux lignes qui disent quand *ne pas* l'appeler.
- **35 tests** (1120 → 1155), dont la vérification bidirectionnelle de `USAGE_GUIDANCE` : aucune entrée ne peut désigner un outil inexistant, et aucun outil ne peut se retrouver sans guidance. Les assertions portent sur ce qu'un **vrai client** reçoit, pas sur les arguments passés à `registerTool` — la divulgation centrale est invisible d'un serveur mocké.

## [2.14.1] - 2026-09-08

Version de maintenance : **aucun changement fonctionnel**. Le catalogue est inchangé (182 outils, 12 prompts, 22 ressources, 6 templates) et aucun schéma annoncé ne bouge — un client déjà connecté ne verra aucune différence. Le contenu est une remise à niveau des dépendances, dont une correction de vulnérabilité et un passage de Vitest en majeure.

### Security

- **`@humanfs/node` 0.16.7 → 0.16.8** ([alerte Dependabot #44](https://github.com/fauguste/boondmanager-mcp-server/security/dependabot), *moderate*) : la copie récursive suivait les fichiers symlinkés et recopiait donc des données situées **hors de l'arbre source**. Dépendance de développement, transitive via `eslint`, jamais empaquetée dans le serveur publié et jamais atteinte à l'exécution : l'exposition réelle se limitait au poste qui lance `npm run lint`. Le correctif est un bump de lockfile seul — `eslint` déclare `^0.16.6`, donc `0.16.8` était déjà dans la plage autorisée, sans mise à jour d'ESLint ni changement de `package.json`. `npm audit` repasse à **0 vulnérabilité**.

### Changed

- **Vitest 4.1.10 → 5.0.0** et `@vitest/coverage-v8` de même (majeure). Aucune adaptation nécessaire : `vitest.config.ts` n'utilise que des options stables (`globals`, `environment`, `include`, `coverage.provider`/`reporter`/`thresholds`), aucune source n'a changé, et les 64 fichiers de tests passent inchangés en tenant les mêmes seuils de couverture. La majeure réoutille la couverture en interne (`istanbul-reports` cède la place à `@vitest/istanbul-lib-*`). Note pour les contributeurs : `@vitest/coverage-v8` déclare un peer **exact** sur `vitest`, donc les deux paquets doivent être bumpés dans le **même** commit — Dependabot en ouvre une PR par paquet et chacune échoue alors sur `npm ci` en `ERESOLVE`, ce qui se lit à tort comme « Vitest 5 casse la suite ».
- **Dépendances applicatives** (toutes dans les plages déjà déclarées, donc lockfile uniquement) : `zod` 4.4.3 → 4.5.4, et en transitif `qs` 6.15.2 → 6.16.0, `fast-uri` 3.1.5 → 3.1.7, plus quelques micro-bumps (`hasown`, `side-channel`, `es-object-atoms`). `@modelcontextprotocol/sdk` reste en **1.30.0** : le niveau de spec MCP négocié est donc toujours `2025-11-25`, inchangé.
- **Outillage de développement** : `eslint` 10.8.1 → 10.9.1, `typescript-eslint` 8.67.0 → 8.69.0, `@types/node` 26.2.0 → 26.4.1, `lint-staged` 17.3.0 → 17.4.1.
- **CI / image Docker** : `github/codeql-action` v4.37.7 → v4.37.9, `docker/setup-buildx-action` et `docker/setup-qemu-action` repinnés sur v4, `softprops/action-gh-release` repinné sur v3, et le digest de l'image de base `node:26-alpine` rafraîchi (`aadf416` → `2d984a1`). Toutes les actions restent épinglées par SHA.

### Documentation

- `docs/distribution.md` suit désormais le référencement dans awesome-ai-plugins ([#194](https://github.com/fauguste/boondmanager-mcp-server/issues/194)).
- `CLAUDE.md` : la section *Testing* annonçait « Vitest 4 » et « 1083 tests » — corrigé en Vitest 5 et **1120 tests** (64 fichiers), le compte réel après les ajouts de la 2.14.0.

## [2.14.0] - 2026-08-21

Photo de justificatif → ligne de frais dans BoondManager ([#179](https://github.com/fauguste/boondmanager-mcp-server/issues/179)). Le ticket demandait « juste un prompt » : la vérification préalable du schéma qu'il imposait a montré que l'outil d'écriture visé ne fonctionnait pas du tout, d'où un lot plus large que prévu. Catalogue : **182 outils** (180 → 182), **12 prompts** (11 → 12), 22 ressources, 6 templates.

### Added

- **Prompt `traiter_note_de_frais`** (+ son miroir `boond_workflow_traiter_note_de_frais`) : à partir d'une photo ou d'un PDF de justificatif joint à la conversation, le runbook extrait la dépense et crée la ligne de frais correspondante. Arguments : `resource_id` (défaut : `boond_application_current_user`), `project_id`, `term`, `contexte` — les deux premiers acceptent un ID ou un libellé. Trois garde-fous font le prompt, chacun verrouillé par un test. (1) **Aucun montant inventé** : un champ illisible, absent ou ambigu est *demandé à l'utilisateur*, pas déduit. (2) **Récapitulatif puis validation explicite avant l'écriture** — étape non optionnelle : `boond_expenses_create` n'est pas idempotent et une lecture visuelle peut se tromper d'un facteur 10 sur un montant ; le prompt doit rendre l'erreur visible *avant* l'appel, pas après. (3) **La limite sur le justificatif est dite** : `boond_documents_create` téléverse depuis une URL uniquement (le serveur MCP ne lit jamais de fichier local — posture délibérée, non contournée ici) et une image collée dans la conversation n'a pas d'URL atteignable par BoondManager, donc la ligne est créée **sans** pièce jointe, avec deux échappatoires nommées : une URL https + `parentType: "expensesReport"`, ou l'attachement manuel dans l'interface. `domains: ["expenses", "application"]` — `resources` est délibérément absent bien que le runbook puisse résoudre un collaborateur par son nom : un prompt est coupé dès qu'**un** de ses domaines est filtré, et `resources` n'est pas dans le profil `finance`, précisément celui pour lequel ce prompt existe.
- **Outil `boond_expenses_default`** (`GET /expenses-reports/default?resource=&term=`) : retourne les référentiels sans lesquels une ligne de frais ne peut pas être écrite. Il existe parce que **les codes de types de frais ne sont publiés nulle part ailleurs** : ils sont définis *par agence*, `/application/dictionary` n'a aucune table de types de frais (ni de clé `expensesreport` dans `setting.state`) et `/agencies/{id}` ne renvoie qu'un nom. La route donne aussi l'`agencyId`, le couple devise / taux de change, les barèmes kilométriques et les couples (projet, prestation) imputables pour cette ressource et ce mois — les deux IDs qu'une ligne ne peut pas omettre et que l'API refuse s'ils ne sont pas imputables. L'outil rend ces références en clair au lieu de renvoyer la réponse brute, qui inline l'intégralité du `timesreport` de la ressource (chaque ligne de temps du mois) : des données qu'aucun payload de frais ne référence, en quantité suffisante pour consommer le budget de caractères.
- `registerCreateTool` accepte un `overrides.description` (même forme que `registerDeleteTool`), ce qui permet à `boond_expenses_create` de dire d'appeler `boond_expenses_default` d'abord.

### Fixed

- **`boond_expenses_create` et `boond_expenses_update` ne pouvaient rien écrire.** `ExpenseCreateSchema` décrivait un modèle qui n'existe pas : `/expenses-reports` est un **conteneur mensuel par ressource** (`term` + `resource`) dont les lignes vivent dans `actualExpenses` — il n'existe pas d'endpoint de ligne de frais. Les champs `amount`, `expenseDate`, `typeOf` et `currency` sont du vocabulaire de *ligne* placé au niveau du *rapport*, `note` s'appelle en réalité `informationComments`, et `state` était typé entier alors que c'est une énumération de chaînes. Envoyé tel quel, ce payload répondait 422 à chaque appel. Les deux schémas sont réécrits sur le modèle réel, avec un `ExpenseLineSchema` imbriqué.

  La RAML ne documente rien de tout ça (`post: description: Create an expenses`, et c'est tout) et `/application/dictionary` publie les *noms* d'attributs sans dire lesquels sont obligatoires : le contrat a été vérifié champ par champ contre l'API réelle. Ce qu'il fallait découvrir, et que les schémas encodent désormais :
  - `exchangeRateAgency` est **obligatoire** à la création (`1002` sinon) → `.default(1)`. À l'inverse `data.type` est *ignoré* par l'API : la chaîne `"expense"` historique n'était pas le bug.
  - `state` est accepté puis **ignoré**, sur POST *comme* sur PUT : l'état est déplacé par le workflow de validation BoondManager, une création part toujours en `savedAndNoValidation`. Le champ disparaît donc des deux schémas — l'exposer promettait une transition que l'endpoint n'effectue pas.
  - Une ligne exige, au-delà de `startDate` / `activityType` / `project` / `delivery` / montant, également `batch`, `isKilometricExpense`, `reinvoiced`, `currency` et `exchangeRate`. L'API les signale **par vagues**, un 422 par groupe : les découvrir à l'essai coûte cinq allers-retours. Ils sont donc `.default()`és sur leur valeur largement majoritaire plutôt que laissés au modèle.
  - `batch` doit être **présent avec un `id` à `null`** quand la ligne n'a pas de lot : `{ id: "0" }` et `{ id: 0 }` sont rejetés (`1002`), une clé absente est un `1017`. C'est le seul champ qui doit survivre au filtrage des `undefined` de `buildJsonApiBody`, d'où son écriture inconditionnelle dans `buildExpenseLine` — idem pour `expenseType`, qui doit être présent et valoir `null` sur une ligne kilométrique.
  - `actualExpenses` en PUT **remplace le tableau entier**, alors que le PUT est par ailleurs partiel (n'envoyer que `informationComments` conserve les lignes). C'est ce champ qui, seul à rompre le motif, efface un mois de frais en silence — dit dans la description du schéma et dans le runbook.
  - L'API **ne déduplique pas** : deux notes de frais peuvent coexister sur le même couple (ressource, mois). Une création à l'aveugle double le mois, d'où l'étape de recherche préalable dans le runbook.
  - **HT et TVA sont dérivés, pas stockés** — c'était la question ouverte du ticket : `amountIncludingTax` (TTC) et `tax` (un **taux** en %, pas un montant) sont ce qui persiste ; `amountExcludingTax` et `taxAmount` sont acceptés à l'écriture, recalculés, et jamais renvoyés. Il n'y avait donc aucun champ à ajouter et rien n'est perdu à les omettre.

  Contrat complet et pièges documentés dans `CLAUDE.md` (section *Expenses / notes de frais*), à modifier contre l'API et non contre l'intuition.

- Le test `reaps idle stateful sessions on sweep` n'accordait que **50 ms** entre la réponse `initialize` et la première passe de balayage. Cette fenêtre doit couvrir un aller-retour HTTP réel *plus* l'instanciation d'un `McpServer` complet et de ses ~180 enregistrements d'outils : le test mesurait la machine, pas la logique de balayage. Il échouait déjà par intermittence (2 fois sur 6 exécutions de la suite complète sur `main`) ; deux outils de plus l'ont rendu quasi systématique, ce qui l'a rendu visible. TTL porté à 1 s, attente à 1,1 s — les deux assertions (une session fraîche n'est pas récoltée, une session expirée l'est) restent intactes.

## [2.13.0] - 2026-08-21

### Added

- **Templates de ressources pour les entités métier** ([#177](https://github.com/fauguste/boondmanager-mcp-server/issues/177)). Six ressources paramétrées — `boond://candidate/{id}`, `boond://resource/{id}`, `boond://contact/{id}`, `boond://company/{id}`, `boond://opportunity/{id}`, `boond://project/{id}` — renvoient la fiche **plus ses onglets bon marché** (`information`, et `technical-data` sur les personnes) en **une seule** `resources/read`, là où le chemin outil coûte 2 à 3 allers-retours `tool_use`/`tool_result`. L'autre gain est le cache : beaucoup d'hôtes MCP mettent en cache le corps d'une ressource pour la durée d'une conversation, ce qu'ils ne font pas des résultats d'outils — et la révision 2026-07-28 ajoute `ttlMs`/`cacheScope` à `resources/read` (SEP-2549, cf. [#170](https://github.com/fauguste/boondmanager-mcp-server/issues/170)), donc c'est le chemin que la spec pousse vers le cache. `ResourceTemplate` est natif dans le SDK 1.30 : contrairement aux icônes, aucun shim — `templates/list` diffuse même tout l'objet de métadonnées, donc `icons` arrive au client tout seul. **Ce que ça n'apporte pas**, à contre-courant de la proposition initiale : le sélecteur `@` de Claude Desktop, qui se remplit depuis `resources/list`. Un template est ici volontairement **non énumérable** (`list: undefined`) — énumérer reviendrait à paginer toute la base Boond dans chaque réponse `resources/list`, à chaque connexion, pour tous les clients. La saisie assistée passe donc par `completions/complete` (`complete: { id }` branché sur le `*_search` du domaine), en **identifiants seuls** : `CompleteResult.completion.values` est un `string[]` substitué verbatim dans la variable d'URI, il n'existe aucun canal pour un libellé lisible. Trois garde-fous, chacun verrouillé par des tests. (1) **L'`{id}` est validé dans le handler** : le SDK compile `{id}` avec le motif par défaut de la RFC 6570, `([^/,]+)` et **non** un motif numérique, si bien que `boond://candidate/1?x=2`, `…/1#f` et `…/..%2Fresources%2F9` correspondent tous au template et arrivent dans `variables.id`, d'où ils partiraient directement dans un chemin d'API — `EntityIdSchema` est le mur, même classe de faille que le garde-fou sur les IDs de documents ([#186](https://github.com/fauguste/boondmanager-mcp-server/issues/186)). (2) **Le corps est toujours du JSON analysable** : le plafond `MAX_RESOURCE_BYTES` (256 Kio) est appliqué en abandonnant des **sections entières**, nommées dans `_omitted`, jamais en coupant le texte sérialisé — une ressource n'a pas de `pageSize`, mais rendre du JSON tronqué casse la seule chose que promet le type MIME. C'est aussi pourquoi les templates réutilisent `projectEntity` (extrait de `formatDetailResponse`) et non `formatDetailResponse` lui-même, qui tronque en milieu de chaîne. (3) **Un onglet en échec ne fait pas perdre la fiche** (`Promise.allSettled` → `_errors`) ; l'échec de la fiche elle-même, si, remonte — une coquille d'onglets vides se lirait comme « cette entité existe et est vide ». Seuls les onglets **bornés** sont agrégés : `actions`, `positionings`, `invoices`, `times-reports` restent des outils, car une ressource est lue en entier ou pas du tout. Progression incluse via le helper existant (`progressReporterFrom`), silencieuse sans `progressToken`. Les URI sont au **singulier** alors que les slugs de dictionnaires sont au pluriel : un template nomme une entité, un dictionnaire nomme une collection de libellés — les deux formes sont publiées, aucune ne doit être alignée sur l'autre.

### Changed

- **La règle d'access-control sur les ressources est réécrite, pas étendue.** « Les ressources ne sont jamais filtrées » était juste pour des tables de codes et fausse pour des données métier : avec `BOOND_MCP_PROFILE=finance`, le domaine `candidates` disparaît de `tools/list`, et laisser `boond://candidate/{id}` lisible rouvrirait exactement ce que l'opérateur a fermé. Désormais : **les ressources statiques de référence** (dictionnaires, `current-user`) **ne sont jamais filtrées ; les templates d'entités suivent le domaine de leur entité**. `registerAllResources(server, policy?)` garde son paramètre **optionnel**, comme `registerAllPrompts` — c'est ce qui maintient le générateur de catalogue et les suites existantes sur la surface complète, donc `TOOLS.md` sans dérive. Documenté dans `CLAUDE.md` et `docs/access-control.md`.

### Fixed

- **Le générateur de catalogue plantait dès qu'une ressource paramétrée était enregistrée.** Le stub capturait le 2ᵉ argument de `registerResource` verbatim et triait sur `a.uri.localeCompare(b.uri)` : avec un `ResourceTemplate` (un objet), `npm run docs:tools` levait un `TypeError`. Les deux formes sont maintenant dans deux compartiments distincts — ce sont de toute façon deux surfaces différentes côté client — et `TOOLS.md` gagne une section `## Resource templates`.
- **Le plafond `MAX_RESOURCE_DESCRIPTION_LENGTH` ne vérifiait rien depuis son introduction.** Le mock de `descriptions.test.ts` lisait `uri`/`description` sur le **premier** paramètre de `registerResource` — la chaîne du nom — donc les deux valaient `undefined` pour les 22 ressources et le filtre du test était un no-op. Les vrais arguments sont lus, et une assertion supplémentaire exige que chaque ressource porte effectivement une description, pour que le plafond ne puisse pas redevenir inerte sans échec de test.

## [2.12.2] - 2026-08-14

### Fixed

- **Tous les outils `*_search` étaient inutilisables sur les clients dont le validateur ne connaît que JSON Schema 2020-12.** Le SDK convertit nos schémas Zod avec `z.toJSONSchema(schema, { target: 'draft-7' })`, ce qui estampille chaque `inputSchema` / `outputSchema` annoncé d'un `"$schema": "http://json-schema.org/draft-07/schema#"`. Un hôte qui valide le `structuredContent` avec un validateur **2020-12 uniquement** (`Ajv2020`) refuse alors de *compiler* le schéma — `no schema with key or ref "http://json-schema.org/draft-07/schema#"` — et l'échec se produit à l'enregistrement de l'outil côté client, donc **avant tout appel** : l'outil n'échoue pas, il devient indisponible. Le symptôme était asymétrique et déroutant : seuls les **59 outils qui déclarent un `outputSchema`** (tous les `*_search`, plus create/update/delete) étaient touchés, alors que les ~120 sans (`*_get`, dictionnaires, reporting) fonctionnaient — bien que les 180 portent le même `$schema` sur leur `inputSchema`. Résultat côté utilisateur : impossible de chercher une entité, seulement de la relire quand on connaît déjà son ID. Correctif : la déclaration de dialecte est retirée des schémas annoncés (`src/schema-dialect.ts`, décorateur de réponses `tools/list` branché via l'API publique `Server.setRequestHandler`, même mécanisme que les icônes). `$schema` ne fait **pas** partie de la forme `Tool.inputSchema` / `Tool.outputSchema` de la spec MCP, et le catalogue n'utilise **aucun mot-clé propre à un dialecte** (ni `$ref`, ni `$defs`, ni `definitions`) : ne rien déclarer est la seule option qui satisfasse à la fois les validateurs 2020-12 et draft-07 — annoncer 2020-12 aurait déplacé la panne vers le client du SDK MCP lui-même, dont l'Ajv 8 est en draft-07 par défaut. Le retrait est récursif mais ne touche que les `$schema` de type *chaîne*, sans quoi un filtre qui s'appellerait `$schema` disparaîtrait de la forme annoncée. Effet de bord bienvenu : **~10 Kio de moins sur `tools/list`** (282,9 Kio au lieu de 293,4). Trois tests le verrouillent sur un vrai client : aucun dialecte annoncé nulle part, les 239 schémas compilent sous `Ajv2020`, et un `structuredContent` réel valide toujours.

## [2.12.1] - 2026-08-13

### Fixed

- **`boond_documents_get` : les identifiants de documents suffixés sont acceptés, et l'échec n'est plus masqué** ([#186](https://github.com/fauguste/boondmanager-mcp-server/issues/186)). Les relations d'entités exposent des IDs de documents **suffixés** (`"resumes": [{ "id": "123_resume" }]`), que `IdSchema` (numérique strict) rejetait : l'appelant en déduisait qu'il fallait retirer le suffixe — et c'est là que le bug devenait invisible. `/documents/123` n'existe pas, mais l'API ne répond `404` que si l'on demande explicitement du JSON ; avec l'en-tête `Accept: */*` qu'envoie `apiDownload`, c'est la **coquille HTML de l'application** qui arrive, en HTTP 200. `isTextMime("text/html")` étant vrai, cette page était retournée comme contenu texte du document : vu de l'appelant, un CV illisible plutôt qu'un ID tronqué. Deux correctifs, chacun verrouillé par des tests. (1) Nouveau `DocumentIdSchema` (`/^\d+(_[A-Za-z]+)?$/`), utilisé **par `boond_documents_get` uniquement** — les autres outils gardent `IdSchema`. L'alphabet du suffixe reste alphabétique pur, donc le garde-fou contre l'injection de segments de chemin (`/`, `..`, `?`, `#`) est intact ; les deux casses sont admises parce que Boond dérive le suffixe de types parents en camelCase (`administrativeFile`). (2) Garde dans `apiDownload` : une réponse `text/html` **sans nom de fichier en `Content-Disposition`** est la coquille de l'app, pas un document — elle lève désormais une erreur explicite qui nomme la cause probable (ID tronqué) plutôt que d'être transmise. Un vrai document HTML, qui lui porte un `Content-Disposition: attachment`, reste téléchargeable. La description de l'outil dit maintenant de reprendre l'ID **tel quel, suffixe compris**.

## [2.12.0] - 2026-08-09

### Added

- **Notifications de progression sur les appels multi-requêtes** ([#178](https://github.com/fauguste/boondmanager-mcp-server/issues/178)). Certains appels d'outils déclenchent plusieurs requêtes séquentielles vers l'API BoondManager derrière un seul `tools/call` — `boond_actions_search` en `pageSize: 500` en fait 5 (plafond `ROUTE_MAX_RESULTS`), un `boond_reporting_*` sur un large périmètre peut tourner des dizaines de secondes, `boond_documents_get` télécharge jusqu'à 5 Mio — et le client ne voyait qu'un appel long, indistinguable d'un blocage. Le serveur émet désormais `notifications/progress` : une étape par chunk pour `apiSearch` (`page n/5`, `total` constant, `progress` strictement croissant, plus une étape de clôture quand le jeu de résultats s'épuise avant le dernier chunk), un encadrement début/fin pour chaque `boond_reporting_*`, et une progression en octets (throttlée à ~10 étapes) pour `boond_documents_get` quand la réponse porte un `Content-Length`. Tout passe par un helper unique, `src/services/progress.ts::progressReporterFrom(extra)`. **Règle de la spec respectée strictement : pas de `progressToken` envoyé par le client → aucune notification**, le reporter est alors un no-op partagé et l'exécution est identique à l'octet près (vérifié en comparant les deux résultats) — ce qui rend la fonctionnalité sans risque pour les clients qui ignorent la progression. Le chemin rapide d'`apiSearch` (un seul appel API, l'écrasante majorité des recherches) reste volontairement silencieux ; `boond_reporting_*` est l'exception assumée, car c'est là que l'étape « démarré » est le seul signal qui sépare « lent » de « planté ». Un échec d'envoi (client déconnecté, flux fermé) est avalé et ne fait jamais perdre son résultat à l'appel : les notifications partent en fire-and-forget, promesse rejetée comme exception synchrone comprises. `apiDownload` ne lit le corps en streaming que lorsque quelqu'un écoute *et* que la taille est annoncée ; sinon il bufferise via `arrayBuffer()` comme avant. **Limite connue** : avec `MCP_HTTP_JSON_RESPONSE=true` il n'y a pas de flux de réponse, les notifications de progression sont donc silencieusement perdues (résultats d'outils inchangés) — documenté à côté de la variable dans `CLAUDE.md`. Hors périmètre volontairement : les prompts et les `boond_workflow_*`, qui rendent un runbook instantanément — c'est le modèle qui enchaîne ensuite les appels, il n'y a rien à instrumenter côté serveur. `notifications/progress` est par ailleurs pérenne : la révision 2026-07-28 conserve explicitement les notifications liées à une requête, contrairement à Sampling / Roots / Logging qu'elle déprécie.

## [2.11.0] - 2026-08-06

Qualité d'usage : les rejets de schéma deviennent une boucle d'auto-correction pour le modèle, la réduction de périmètre devient praticable sans connaître les 38 domaines, les icônes protocolaires arrivent et l'ordre de `tools/list` est verrouillé ([#168](https://github.com/fauguste/boondmanager-mcp-server/issues/168)). Catalogue inchangé : **180 outils, 11 prompts, 22 ressources**.

### Added

- **Rejets de filtres auto-correctifs** (SEP-1303) : un appel `boond_*_search` avec un mauvais nom de filtre ne renvoie plus « Unrecognized key: "mainManagers" » mais la correction — `Filtre inconnu « mainManagers » → utiliser `perimeterManagers` : IDs des managers dont on veut l'équipe (pour « mes données / mon équipe », `perimeterDynamic: ["data"|"managers"]`)`, suivie de la liste des filtres acceptés. Nouvelle table `src/schemas/filter-aliases.ts` (confusions globales + par endpoint : `states` → `resourceStates` / `candidateStates` / `opportunityStates` / `projectStates` selon la route, `typeOf` → `typesOf` sur les contacts, absence de filtre de type sur `/companies`, `maxResults` → `pageSize`…), repli « vouliez-vous dire » par distance d'édition pour les simples fautes de frappe, et URI de la ressource `boond://dictionary/*` à lire quand la valeur est un ID d'état/type. Le message est installé par `src/tools/validation-wrapper.ts` sur les outils de recherche — `*_search` **ou** `openWorldHint: true`, ce qui couvre aussi la famille `boond_reporting_*`, qui porte le même vocabulaire piégeux sans le suffixe — via un Proxy de registration par domaine (`src/tools/registration-decorators.ts`) : aucun des 38 fichiers de domaine ne change. Une correction n'est proposée que si l'endpoint accepte réellement le filtre de remplacement (sinon le modèle enchaînerait un 2ᵉ rejet puis abandonnerait le filtre, présentant une liste non filtrée comme filtrée), le nombre de lignes de correction est plafonné, et les tables sont lues via `Object.hasOwn` (un filtre nommé `constructor` ne résout plus vers `Object.prototype`). **Le `inputSchema` annoncé reste strictement identique** (`additionalProperties: false` compris, vérifié par test), et il n'y a **aucun second parse** sur le chemin chaud — contrairement aux deux options envisagées dans l'issue, la validation reste celle du SDK, seul son message change. À noter : la conversion en *tool error* (`isError: true`) exigée par SEP-1303 était déjà faite par le SDK 1.30 ; ce qui manquait était un message exploitable.
- **Profils d'accès préconfigurés** : nouvelle variable `BOOND_MCP_PROFILE` (`recruiting`, `sales`, `finance`, `delivery`, `admin` ; CSV = union, casse indifférente) définie dans `src/config/profiles.ts`. Réduire le périmètre exposé ne demande plus de composer `BOOND_MCP_DOMAINS` en connaissant les 38 domaines : `BOOND_MCP_PROFILE=finance` expose 59 outils au lieu de 180 (40 en lecture seule). Précédence explicite et testée : `BOOND_MCP_DOMAINS` > `BOOND_MCP_PROFILE` > tout, puis `BOOND_MCP_EXCLUDE_DOMAINS` dans tous les cas (deny gagne toujours) ; l'axe opérations (`BOOND_MCP_OPERATIONS` / `BOOND_MCP_READ_ONLY`) reste orthogonal. Un profil inconnu est ignoré avec un warning, jamais fatal, et ne produit jamais une surface vide. `application` est présent dans tous les profils (il porte la résolution dictionnaire / `current-user`) ; `resources` est présent dans `recruiting`, `sales` et `delivery` — 8 des 11 prompts l'orchestrent, et un prompt est coupé dès qu'un seul de ses domaines manque : l'exclure faisait tomber `recruiting` à 2 prompts et `sales` à 1, soit ~10 outils gagnés contre la quasi-totalité des runbooks. `finance` et `admin` ne l'incluent pas (aucun de leurs runbooks n'y touche) : la règle est de compter les prompts conservés, profil par profil, pas d'ajouter `resources` partout. Comptages par profil (générés) : `recruiting` 88 outils / 9 prompts, `sales` 96 / 8, `finance` 59 / 1, `delivery` 53 / 5, `admin` 18 / 0. Exposé comme `mcp_profile` dans `manifest.json::user_config` ; contenu de chaque profil et comptages **générés** dans `docs/access-control.md`.
- **Icônes au niveau protocole** (SEP-973) : outils, prompts et ressources portent désormais une icône **par domaine** (38 glyphes réutilisés, pas 180), en SVG inline `data:` URI — rien à héberger, aucun fetch côté client. Coût mesuré : **~40 Kio, soit ~14 % du payload `tools/list`** (295 Kio) ; plafonné par test, en absolu et en part du payload (`src/tools/descriptions.test.ts`) ainsi qu'icône par icône (`src/icons.test.ts`). Nouvelle variable **`BOOND_MCP_ICONS=0|false|no|off`** pour les déploiements qui ne les affichent pas (passerelles, clients texte). Le SDK 1.30 type `icons` sur `Tool`/`Prompt` mais ne les émet pas (ses handlers `tools/list` / `prompts/list` reconstruisent chaque entrée champ par champ), d'où un décorateur de réponses branché via l'API publique `Server.setRequestHandler` (`src/icons.ts`) ; les ressources, dont le listing propage toute la config, les portent nativement. `TOOLS.md` les ignore volontairement (c'est un catalogue texte).
- **Ordre de `tools/list` verrouillé par test** : devenu recommandation protocolaire dans la révision 2026-07-28 (cache client + taux de hit du prompt cache). Trois tests dans `src/server.test.ts` — deux `registerAll` successifs produisent la même séquence, deux serveurs réels annoncent le même ordre au client, et cette séquence est exactement la concaténation des registrars dans l'ordre de `TOOL_REGISTRARS`. L'invariant est documenté au-dessus du tableau : son ordre est une garantie protocolaire, pas une commodité de lecture.
- **Installation en un formulaire dans Claude Code : plugin + marketplace** ([#174](https://github.com/fauguste/boondmanager-mcp-server/issues/174)). `/plugin marketplace add fauguste/boondmanager-mcp-server` puis `/plugin install boondmanager-mcp@boondmanager` → le formulaire des **14 mêmes options** que l'extension `.mcpb` s'affiche, et le serveur MCP local (stdio) démarre. Plus de `claude mcp add` avec trois secrets collés à la main : les 5 champs sensibles vont dans le Keychain (`sensitive: true` réservé à eux — le Keychain partage un budget d'environ 2 Ko **avec les tokens OAuth de Claude Code**), les options non sensibles dans `pluginConfigs` du `settings.json` utilisateur. `manifest.json` **reste la source de vérité unique** : `plugins/boondmanager-mcp/.claude-plugin/plugin.json` et `plugins/boondmanager-mcp/.mcp.json` sont **générés** par `scripts/generate-plugin-manifest.mjs` (`npm run plugin:manifest`, drift bloqué en CI comme pour `TOOLS.md`) — deux copies écrites à la main des mêmes 14 options auraient divergé au premier ajout d'option. Le générateur porte toutes les différences de format (`user_config` → `userConfig`, `display_name` → `displayName`, `repository` objet → URL, clés MCPB non transposables écartées) et **refuse** un champ d'option qu'il ne sait pas mapper. Le plugin lance `npx boondmanager-mcp-server@X.Y.Z` **épinglé** : le payload copié dans le cache utilisateur est deux petits JSON, et la version installée est auditable. Ce pin est la copie de version qui se fossilise sans bruit (un vieux pin réinstalle indéfiniment une vieille release sans que rien ne le signale), d'où sa propre ligne dans le contrôle de cohérence de version en CI, aux côtés de `plugin.json` et `marketplace.json`. Ce canal **ne remplace ni le `.mcpb`** (Claude Desktop) **ni le MCP Registry** (index mirroré par les agrégateurs) : trois publics, trois formats. Transport stdio uniquement — l'OAuth du transport HTTP reste réservé aux passerelles. À noter : Claude Code déclare la capability `elicitation`, donc la confirmation de suppression fonctionne sur ce canal (pas de repli en suppression directe).

### Changed

- **Confirmation de suppression : enum titré au lieu d'un booléen** (SEP-1330 / SEP-1034). `confirmDeletion()` demande maintenant un `confirmation` de type `string` avec `oneOf: [{const:"delete",title:"Supprimer définitivement"},{const:"cancel",title:"Annuler"}]` et `default: "cancel"` — la réponse sûre est celle pré-sélectionnée, et la conséquence est dans le libellé de l'option (une case « Confirmer la suppression » est facile à cocher par erreur, et pré-cochée par certains hôtes). L'interprétation est stricte dans la direction sûre : seuls `confirmation: "delete"` — ou l'ancien `confirm: true`, **toujours honoré** — déclenchent la suppression ; `cancel`, une valeur inconnue ou un `content` vide annulent (`deleted: false` + `reason`). Le champ n'est volontairement **pas** `required` : le SDK valide la réponse contre ce schéma avec Ajv et un rejet lève une exception, qui retomberait dans le repli « supprimer quand même ». Et parce que ce rejet reste possible malgré tout (un hôte qui n'implémente pas les enums titrés affiche un champ texte libre, l'utilisateur tape « annuler »), une réponse hors-schéma est explicitement traitée comme un **refus** (`reason: "invalid-confirmation-response"`) et non comme un aller-retour cassé — supprimer sur un « non » explicite serait irréversible. Inchangé : sans capability `elicitation`, ou si le transport échoue, le comportement historique (suppression directe) s'applique. **Note de compatibilité** : un client qui répondait en dur `confirm: false` obtient désormais la raison `not-confirmed` au lieu de `confirm=false` (même issue : rien n'est supprimé).
- **Plafonds de pagination qui s'expliquent** : `page > 100` répond « plafond MAX_SEARCH_PAGE : affiner les filtres plutôt que paginer plus loin » et `pageSize > 500` cite la limite, au lieu du « Too big: expected number to be <=100 » par défaut de Zod. De même, un filtre de dictionnaire recevant un libellé (`resourceStates: ["actif"]`) répond « ID entier attendu (pas un libellé) : résoudre l'ID via les ressources `boond://dictionary/*` ou `boond_application_dictionary` » — tandis qu'un filtre d'**IDs d'entités** (`perimeterManagers`, `companies`, `flags`, `influencers`, `reporting*`…) renvoie vers la recherche de l'entité concernée, les dictionnaires ne contenant que des états/types.
- **Une variable d'environnement définie mais vide compte partout comme « non configurée »**, invariant désormais verrouillé par tests. Les deux canaux d'installation packagés (extension `.mcpb`, plugin Claude Code) substituent `${user_config.KEY}` dans les **14** variables `BOOND_*` : elles sont donc toujours *définies*, y compris pour les options que l'utilisateur n'a jamais touchées — un formulaire à moitié rempli livre des chaînes vides, pas des clés absentes. Trois formes doivent se lire « non configuré » : `""`, des espaces seuls, et un `"${…}"` non substitué. C'est le miroir de la règle `MCP_HTTP_ALLOWED_HOSTS` (une valeur vide ne doit jamais désactiver silencieusement un contrôle) : ici elle ne doit jamais *activer* silencieusement une restriction, ce qui masquerait l'essentiel du catalogue sans cause visible. Corrigé au passage : `envOrUndefined` (`boond-client.ts`) acceptait une valeur composée uniquement d'espaces, si bien que `BOOND_BASE_URL=" "` devenait l'URL de base des requêtes et échouait en erreur de fetch opaque. Les deux booléens (`mcp_read_only`, `confirm_delete`) arrivent comme des *chaînes* et portent un `default` explicite : `"false"` ne se lit pas « renseigné, donc actif », et toute valeur ambiguë tranche dans la direction sûre (toutes opérations autorisées, confirmation de suppression *conservée*).

### Documentation

- `docs/access-control.md` : section *Profils préconfigurés* (contenu, comptages d'outils/prompts générés depuis les registrations réelles, cumul de profils, précédence) et mention de `BOOND_MCP_PROFILE` dans le tableau des variables. Y est aussi documentée la raison de la présence de `resources` dans presque tous les profils (un prompt est coupé dès qu'un seul de ses domaines manque) et la façon de revenir à un périmètre plus strict via `BOOND_MCP_EXCLUDE_DOMAINS`.
- `README.md` : `BOOND_MCP_PROFILE` et `BOOND_MCP_ICONS` (avec le coût mesuré) documentés. Nouvelle section *Installation → Claude Code (plugin, recommandé)* : les trois commandes, où atterrissent les secrets, le préfixe d'outil côté client (`mcp__boondmanager__boond_*`, celui à utiliser dans une allow-list de permissions) et la façon de passer à une nouvelle version ; l'ancienne section devient *Claude Code (manuel, `claude mcp add`)*.
- `docs/distribution.md` : ligne *Claude Code plugin marketplace* dans *Where it ships*, 7ᵉ point de vérification post-tag (le rafraîchissement se fait chez l'utilisateur : c'est le seul canal où « publié » et « ce que les gens ont » peuvent diverger durablement) et section *Channel boundaries* disant explicitement ce que chaque format ne remplace pas.
- `CLAUDE.md` : nouvelles sections *Icons (SEP-973)* et *Deterministic `tools/list` Order* ; §*Search Filter Naming* dit maintenant ce qui se passe réellement sur un mauvais nom de filtre (et pourquoi c'est un wrapper de **schéma**, pas de handler : le SDK valide avant d'appeler le handler) ; §*Delete Confirmation* et §*Access Control* mises à jour.

## [2.10.0] - 2026-08-04

Remise à niveau sur la révision de spec MCP **2025-11-25** (celle que le SDK négocie déjà), fermeture d'un trou de validation HTTP et sortie de la fenêtre EOL de Node 20 ([#167](https://github.com/fauguste/boondmanager-mcp-server/issues/167)). Catalogue inchangé : **180 outils, 11 prompts, 22 ressources**.

> ⚠️ **BREAKING** : le prérequis runtime passe à **Node.js >= 22**. Node 20 est en fin de vie depuis le 2026-04-30 et n'est plus testé en CI. Les utilisateurs restés en 20 doivent mettre à jour leur runtime (l'image Docker tournait déjà sur Node 26).

### Added

- **`instructions` au niveau serveur** : le serveur annonce désormais, dans le résultat d'`initialize`, un jeu de règles transverses (`src/instructions.ts`) — convention de nommage `boond_{domaine}_{opération}`, filtres de périmètre (`perimeterDynamic` / `perimeterManagers` / `perimeterAgencies` + `narrowPerimeter`, et le rejet de `mainManagers` & co par les schémas `.strict()`), vocabulaire préfixé de `keywords` (`CSOC`, `CCON`, `CAND`, `COMP`, `AO`, `PRJ`, `MIS`, `PROD`, `CTR`), économie de contexte (`fields`, `pageSize`, plafond `page ≤ 100`) et résolution des états/types via les ressources `boond://dictionary/*`. Chaque règle est **rattachée aux endpoints qui l'acceptent réellement** : le périmètre aux 6 recherches principales + `boond_reporting_*` (les domaines de référence n'exposent que `keywords`/`page`/`pageSize`), `keywordsType` aux 4 schémas qui le déclarent, `typesOf` aux contacts seuls — les sociétés n'ont pas de filtre de type. Le bloc dit aussi qu'un rejet `.strict()` peut signifier « filtre non supporté par cet endpoint » et pas seulement « mauvais nom », et qu'un préfixe `keywords` hors liste n'est pas rejeté mais renvoie 0 résultat (à ne pas lire comme « aucune entité liée »). Un nouveau `src/instructions.test.ts` épingle ces affirmations aux schémas Zod correspondants pour qu'elles ne puissent pas diverger. Longueur plafonnée à 4000 caractères et testée (3,7 Ko aujourd'hui).
- **`Implementation.description`** (nouveauté 2025-11-25) : l'identité annoncée à l'`initialize` porte désormais une description, lue depuis `package.json` — pas de source de vérité supplémentaire à synchroniser au moment des releases.

### Security

- **Validation de l'en-tête `Origin`** (exigence de la spec 2025-11-25) : le transport HTTP renvoie désormais un `403 Forbidden` sur un `Origin` hors liste blanche, en complément de la validation `Host` déjà en place (anti DNS rebinding). Nouvelle variable `MCP_HTTP_ALLOWED_ORIGINS`, mêmes sémantiques que `MCP_HTTP_ALLOWED_HOSTS` (`*` seul = désactivation explicite, `*` mélangé = ignoré + warning ; une valeur vide n'est **pas** une désactivation et retombe sur le défaut). En écoute loopback, le défaut accepte **toute origine loopback quel que soit le port** (`http`/`https` sur `localhost` / `127.0.0.1` / `[::1]`) plus l'origine de `MCP_HTTP_PUBLIC_URL` si elle est définie : rien n'est *servi* depuis le port MCP, donc les origines légitimes sont d'autres ports locaux (MCP Inspector sur `:6274`, un serveur de dev sur `:5173`) ou l'URL publique du reverse proxy. La propriété anti-rebinding est intacte — une origine distante reçoit toujours un `403`, la comparaison portant sur le *littéral* du hostname (`http://127.0.0.1.nip.io` est rejeté). Une liste explicitement configurée reste, elle, comparée à l'identique (port compris). **Une requête sans `Origin` reste acceptée** (curl, gateways, clients MCP non-navigateur) ; `/healthz` et le document de découverte RFC 9728 (`/.well-known/oauth-protected-resource*`) sont exemptés — ce dernier est public, sans credential, et n'est consulté par un navigateur que parce qu'un `401` l'y a envoyé : un `403` y bloquerait le bootstrap OAuth.

### Changed

- **Prérequis Node.js : >= 22** (`package.json::engines`, `manifest.json::compatibility.runtimes`). Matrice CI `[20, 22, 24]` → `[22, 24, 26]` ; les étapes épinglées sur Node 22 (validation MCPB, drift check `TOOLS.md`, cohérence des versions, upload de couverture) restent dans la matrice. Workflows `api-monitor` passés de Node 20 à 22.
- **Boilerplate transverse retiré des descriptions d'outils** : la ligne « Périmètre orga : `perimeterAgencies`… » et l'avertissement « utilisez les filtres structurés / noms exacts de l'API », identiques dans les 6 descriptions de recherche, sont supprimés au profit du bloc `instructions` — 1,9 Ko de moins dans `tools/list`. Le bilan net sur le budget de contexte reste **+1,8 Ko par session** (bloc de 3,7 Ko) : les spécificités par endpoint (préfixes `keywords` admis, valeurs de `keywordsType`, tri) restent volontairement dans les descriptions, puisque c'est précisément là que le modèle doit aller les chercher. Un test vérifie que ces deux formulations ne réapparaissent pas côté outils. Au passage, `resources.ts` affirmait qu'un nom de filtre inconnu était « silencieusement ignoré » — c'est faux, les schémas sont `.strict()`.
- **Dev-dependencies** : bump de `typescript-eslint` (8.65.0 → 8.66.0) et `lint-staged` (17.2.0 → 17.3.0) — lockfile uniquement, rien n'est embarqué dans le paquet publié.

### Fixed

- **Démarrage résilient à un `package.json` malformé** : `readPackageManifest()` faisait ses accès de propriétés hors du `try`, si bien qu'un fichier se parsant en `null` (ou en scalaire) provoquait un `TypeError` à l'évaluation du module — serveur qui ne démarre plus, avec une pile d'import opaque. Le résultat du parse est désormais validé comme objet avant usage, et les placeholders (`0.0.0-unknown`) reprennent leur rôle. Trois cas de dégradation sont couverts par des tests.

### Documentation

- `CLAUDE.md` : nouvelles sections *MCP Spec Level* (révision négociée = celle du SDK, `2025-11-25` ; révision publiée = `2026-07-28`, suivie dans [#170](https://github.com/fauguste/boondmanager-mcp-server/issues/170)) et *Server Identity & Instructions* ; références obsolètes « 2025-03-26 » / « 2025-06-18 » corrigées.
- `README.md`, `README-docker.md` : `MCP_HTTP_ALLOWED_ORIGINS` documentée (défaut loopback port-agnostique, exemptions, sémantique de la valeur vide), prérequis Node mis à jour.
- `docs/oauth.md` : note à l'attention des intégrateurs — la DCR ([RFC 7591](https://datatracker.ietf.org/doc/html/rfc7591)) est dépréciée dans la révision 2026-07-28 au profit des *Client ID Metadata Documents*, et les clients doivent valider le paramètre `iss` ([RFC 9207](https://datatracker.ietf.org/doc/html/rfc9207)). Côté serveur (protected resource), rien à changer.

## [2.9.0] - 2026-08-03

Lisibilité des résultats de recherche sur les entités transactionnelles et généralisation de la projection `fields` à l'ensemble des outils de recherche. Catalogue inchangé : **180 outils, 11 prompts, 22 ressources** — l'évolution porte sur les schémas d'entrée et le rendu des listes.

### Added

- **`fields` généralisé à tous les outils de recherche** ([#172](https://github.com/fauguste/boondmanager-mcp-server/pull/172)) : la projection côté client, jusqu'ici réservée aux six outils de recherche principaux, est ajoutée au `SearchSchema` de base et aux douze schémas qui en étaient dépourvus (`/actions`, `/invoices`, `/orders`, `/deliveries`, `/payments`, `/purchases`, `/absences`, `/advantages`, `/positionings`, `/provider-invoices`, `/notifications`, `/validations`). Les domaines à fort volume disposent désormais de la même échappatoire économe en tokens que les autres : `fields: ["number", "date"]` remplace la ligne de résumé standard, au lieu d'un `_get` par ligne. `boond_timesheets_search` et la famille `boond_reporting_*` en sont volontairement exclus — ils passent par leurs propres formateurs, le paramètre serait accepté puis silencieusement ignoré. Un nouveau `src/tools/fields-projection.test.ts` verrouille le passage de `params.fields` pour les douze outils écrits à la main.

### Fixed

- **Lignes de résultats identifiables sur les entités sans nom ni titre** ([#172](https://github.com/fauguste/boondmanager-mcp-server/pull/172)) : `/invoices`, `/orders`, `/actions`, `/deliveries-groupments` et `/projects` s'affichaient en en-tête nu (`[order #1234] | Statut: 1`) alors que les attributs métier étaient déjà dans la charge utile. `formatEntitySummary` retombe désormais sur les identifiants métier — `number`, `reference`, la date (ou la fenêtre `startDate`→`endDate`), jusqu'à deux montants de chiffre d'affaires, `typeOf` et un extrait de `text` libellé `Note: "…"` — **uniquement** lorsque la ligne n'a ni `firstName`/`lastName`, ni `name`, ni `title`, ni `value`. `/resources` et `/opportunities` portent aussi `reference` et des montants mais se lisent déjà bien : le repli reste désactivé pour eux et leur sortie est inchangée octet pour octet (verrouillé par des tests de régression).
- **Robustesse de l'extrait `text`** : l'extrait n'est produit que si `text` est une chaîne (`text: null` n'imprime plus `null`, un objet imbriqué plus `[object Object]`), il est libellé et cité pour que le modèle le lise comme une donnée et non comme du texte serveur. Le strip HTML `/<[^>]*>/` — qui mangeait le texte utilisateur entre un `<` et un `>` ultérieur (`Relancer si < 3 jours > sinon cloturer`) — est remplacé par un motif exigeant un nom de balise et gérant les valeurs d'attributs entre guillemets ; les commentaires HTML sont retirés et les entités décodées. La troncature s'effectue sur les points de code, donc un emoji sur la limite ne peut plus devenir un demi-surrogate.
- **Troncature des listes sur les frontières de ligne** : les lignes enrichies font dépasser `CHARACTER_LIMIT` à une page de 500 résultats `/actions` ; la coupe au milieu d'une ligne émettait une demi-ligne d'apparence complète et masquait le décompte. Le message de troncature indique maintenant `shown/total ligne(s) affichée(s)`.
- **Cohérence texte / `structuredContent`** : `buildListStructured` projette à travers le même sac `entity.attributes ?? entity` que le chemin texte — les lignes plates de référence (`/calendars`, charges de dictionnaire) revenaient en identifiants nus. Les lignes plates sans `id` sont rendues `[item]`, comme dans le résumé standard, au lieu de `[#?]`. Un `renderAttributeValue()` partagé garantit que les montants en forme d'objet s'affichent identiquement sur les deux chemins, et `hasValueIdentity()` corrige l'asymétrie sur `value` falsy (`null` / `""` imprimaient un jeton bidon *et* supprimaient le repli ; un `0` numérique reste une étiquette valide).

### Changed

- **Description de `fields` resserrée** (271 → 125 caractères) : elle est dupliquée dans ~32 schémas d'outils, ce qui rend ~4,7 Ko de la charge utile `tools/list`.
- **Dépendances runtime (transitives)** : bump de `hono` (4.12.31 → 4.12.34, [GHSA-8j4g-w8fx-2239](https://github.com/advisories/GHSA-8j4g-w8fx-2239) — ReDoS dans le middleware CORS) et d'`ip-address` (10.2.0 → 10.4.0, [GHSA-mwp4-54f8-5fhr](https://github.com/advisories/GHSA-mwp4-54f8-5fhr) — octets à zéro non significatif décodés en décimal, contournement SSRF). Toutes deux transitives du SDK MCP (`@hono/node-server`, `express-rate-limit`) et non utilisées par le serveur — le transport HTTP s'appuie sur `node:http`. Lockfile uniquement, `package.json` inchangé ; `npm audit` : 2 → 0 vulnérabilité.

## [2.8.3] - 2026-08-03

Release de maintenance : correctifs de sécurité des dépendances transitives, mise à jour du SDK MCP et de la chaîne d'outillage CI. Aucun changement fonctionnel. Catalogue inchangé : **180 outils, 11 prompts, 22 ressources**.

### Security

- **Deux advisories transitives corrigées** (`npm audit` : 2 → 0 vulnérabilité côté runtime) :
  - `fast-uri` (3.1.4 → 3.1.5) — [GHSA-7p8r-x3mc-p8w7](https://github.com/advisories/GHSA-7p8r-x3mc-p8w7), *host confusion* via introducteur d'autorité `\` (severity high). Dépendance transitive d'`ajv` (8.17.1 → 8.18.0).
  - `@hono/node-server` (1.19.14 → 2.0.12) — [GHSA-frvp-7c67-39w9](https://github.com/advisories/GHSA-frvp-7c67-39w9), *path traversal* dans `serve-static` sous Windows via backslash encodé `%5C` (severity moderate). Rendu possible par l'élargissement de plage du SDK MCP 1.30.0 (`^1.19.9 || ^2.0.5`). Dépendance transitive du SDK, non utilisée directement par le serveur (le transport HTTP s'appuie sur `node:http`) ; lockfile uniquement, aucun changement de `package.json`.

### Changed

- **SDK MCP** ([#163](https://github.com/fauguste/boondmanager-mcp-server/pull/163)) : bump de `@modelcontextprotocol/sdk` (1.29.0 → 1.30.0) — la nouvelle version élargit sa plage `@hono/node-server` (`^1.19.9 || ^2.0.5`). Aucun ajustement de code nécessaire.
- **Dev-dependencies** ([#161](https://github.com/fauguste/boondmanager-mcp-server/pull/161), [#164](https://github.com/fauguste/boondmanager-mcp-server/pull/164)) : bump d'`eslint` (10.7.0 → 10.8.0), `typescript-eslint` (8.64.0 → 8.65.0), `prettier` (3.9.5 → 3.9.6), `lint-staged` (17.1.0 → 17.2.0) et `@types/node` (26.1.1 → 26.1.2) — lockfile uniquement, rien n'est embarqué dans le paquet publié.
- **GitHub Actions** ([#162](https://github.com/fauguste/boondmanager-mcp-server/pull/162), [#166](https://github.com/fauguste/boondmanager-mcp-server/pull/166)) : bump d'`actions/checkout` (v7.0.0 → v7.0.1), `github/codeql-action` (v4.37.1 → v4.37.4) et `docker/login-action` — digests réépinglés dans tous les workflows.
- **Image Docker** ([#165](https://github.com/fauguste/boondmanager-mcp-server/pull/165)) : bump du digest de l'image de base `node:26-alpine`, la reconstruction embarque les derniers correctifs amont.

## [2.8.2] - 2026-07-23

Release de maintenance : mises à jour de sécurité et de correctifs des dépendances (Dependabot) et fiabilisation des tests HTTP. Aucun changement fonctionnel. Catalogue inchangé : **180 outils, 11 prompts, 22 ressources**.

### Changed

- **Dépendances runtime (transitives)** : bump de `hono` (4.12.25 → 4.12.31, [#159](https://github.com/fauguste/boondmanager-mcp-server/pull/159)), `body-parser` (2.2.2 → 2.3.0, [#157](https://github.com/fauguste/boondmanager-mcp-server/pull/157)) et `fast-uri` (3.1.2 → 3.1.4, [#160](https://github.com/fauguste/boondmanager-mcp-server/pull/160)) — correctifs amont, lockfile uniquement.
- **Dev-dependencies** : bump de `brace-expansion` (5.0.6 → 5.0.8, [#155](https://github.com/fauguste/boondmanager-mcp-server/pull/155), [#158](https://github.com/fauguste/boondmanager-mcp-server/pull/158)) et du groupe dev-dependencies ([#150](https://github.com/fauguste/boondmanager-mcp-server/pull/150), [#153](https://github.com/fauguste/boondmanager-mcp-server/pull/153)) — rien n'est embarqué dans le paquet publié.
- **GitHub Actions & image de base** : bump des groupes d'actions Dependabot ([#151](https://github.com/fauguste/boondmanager-mcp-server/pull/151), [#154](https://github.com/fauguste/boondmanager-mcp-server/pull/154)) et de l'image Docker Node ([#149](https://github.com/fauguste/boondmanager-mcp-server/pull/149)).

### Fixed

- **Fiabilisation des tests HTTP** ([#156](https://github.com/fauguste/boondmanager-mcp-server/pull/156)) : suppression de la flakiness `EADDRINUSE` en utilisant des ports éphémères.

## [2.8.1] - 2026-07-08

Correctif du plafond `maxResults` par route (signalement de l'équipe technique BoondManager) et mises à jour de maintenance (Dependabot). Catalogue inchangé : **180 outils, 11 prompts, 22 ressources**.

### Fixed

- **Respect du plafond `maxResults` de BoondManager sur la route `/actions`** ([#148](https://github.com/fauguste/boondmanager-mcp-server/pull/148)) : l'équipe technique de BoondManager a signalé que des appels à `/api/actions` avec `maxResults > 100` provoquent des dépassements mémoire de leur côté (alertes internes, puis repli silencieux sur 30). Les outils de recherche ne passent plus directement par `apiRequest` mais par une nouvelle couche `apiSearch` qui applique un plafond `maxResults` par route (`ROUTE_MAX_RESULTS` dans `src/constants.ts`, `/actions` → 100). Quand la taille de page demandée dépasse le plafond de la route, la requête est **découpée de façon transparente** en tranches ≤ plafond, puis les pages sont fusionnées : l'appelant reçoit sa page complète (jusqu'à 500) « d'un coup », mais BoondManager ne reçoit jamais `maxResults` au-delà du plafond. Aucune régression sur les autres routes (chemin rapide à appel unique, plafond par défaut = `MAX_PAGE_SIZE`). Pour plafonner une future route, il suffit d'ajouter une entrée à `ROUTE_MAX_RESULTS`.

### Changed

- **Dev-dependencies** ([#144](https://github.com/fauguste/boondmanager-mcp-server/pull/144), [#146](https://github.com/fauguste/boondmanager-mcp-server/pull/146)) : mise à jour de la chaîne de build/test (vitest, typescript-eslint, @types/node, …) — lockfile uniquement, rien n'est embarqué dans le paquet publié.
- **GitHub Actions** ([#139](https://github.com/fauguste/boondmanager-mcp-server/pull/139), [#140](https://github.com/fauguste/boondmanager-mcp-server/pull/140), [#143](https://github.com/fauguste/boondmanager-mcp-server/pull/143), [#145](https://github.com/fauguste/boondmanager-mcp-server/pull/145), [#147](https://github.com/fauguste/boondmanager-mcp-server/pull/147)) : bump de `codeql-action` (4.36.3), `docker/build-push-action` (7.3.0), `docker/login-action` (4.4.0), `docker/setup-qemu-action` (4.2.0), `docker/setup-buildx-action` ; regroupement des mises à jour d'actions Dependabot ([#145](https://github.com/fauguste/boondmanager-mcp-server/pull/145)).
- **Image Docker** : la reconstruction embarque les derniers correctifs de l'image de base Node.

## [2.8.0] - 2026-06-29

Extension des capacités d'écriture (4 nouveaux outils `*_create`) et nouveau mode d'authentification statique pour le transport HTTP. Catalogue : **180 outils** (176 → 180), 11 prompts, 22 ressources.

### Added

- **Quatre nouveaux outils de création** ([#135](https://github.com/fauguste/boondmanager-mcp-server/pull/135)), complétant la couverture write des domaines de gestion :
  - **`boond_deliveries_create`** : créer une prestation / livraison.
  - **`boond_payments_create`** : créer un paiement.
  - **`boond_provider_invoices_create`** : créer une facture fournisseur.
  - **`boond_timesheets_create`** : créer une feuille de temps.
- **Authentification HTTP statique** ([#135](https://github.com/fauguste/boondmanager-mcp-server/pull/135)) : nouvelle variable `BOOND_HTTP_STATIC_AUTH` (`true`/`1`/`yes`). Quand elle est activée, le transport HTTP utilise les credentials d'environnement (JWT statique, comme en stdio) au lieu d'exiger un `Authorization: Bearer` OAuth par requête. Pensé pour les déploiements mono-locataire, les pipelines CI et les passerelles internes (ex. Hermes) qui n'ont pas de flux OAuth. Le serveur refuse de démarrer (`exit 1`) si le mode est activé sans credentials (`BOOND_USER_TOKEN` + `BOOND_CLIENT_TOKEN` + `BOOND_CLIENT_KEY`, ou `BOOND_API_TOKEN`). Absente ou désactivée, le comportement reste le mode OAuth2 *protected resource* par défaut. Merci @DemeulemeesterxMaxime pour la contribution.

## [2.7.1] - 2026-06-26

Correctif du `405 Method Not Allowed` sur la mise à jour des principales entités. Aucun changement de catalogue — toujours **176 outils, 11 prompts, 22 ressources**.

### Fixed

- **Les outils `*_update` renvoyaient systématiquement `405 Method Not Allowed` (PATCH sur la ressource de base)** ([#134](https://github.com/fauguste/boondmanager-mcp-server/issues/134)) : comme pour les opportunités ([#124](https://github.com/fauguste/boondmanager-mcp-server/issues/124)), l'API BoondManager n'accepte pas `PATCH` sur la ressource de base de ces entités. La mise à jour cible désormais `PUT /{entité}/{id}/information` (endpoint documenté dans la RAML). Le corps reste partiel — seuls les champs fournis sont envoyés. Entités corrigées : **candidates, contacts, companies, resources, projects, products, invoices, orders**. Merci @ebktva pour le signalement détaillé et l'analyse de la cause racine.

## [2.7.0] - 2026-06-19

Nouvel outil `boond_actions_update` pour modifier une action sans la supprimer/recréer. Catalogue : **176 outils** (175 → 176), 11 prompts, 22 ressources.

### Added

- **`boond_actions_update`** ([#125](https://github.com/fauguste/boondmanager-mcp-server/issues/125)) : met à jour une action existante via `PUT /actions/{id}` (mise à jour partielle — seuls les champs fournis sont envoyés). Champs modifiables : `typeOf`, `title`, `text`, `startDate`, `endDate`. **Aucune relation n'est transmise dans le corps** : le rattachement `dependsOn`, le `positioning` et la synchronisation calendrier (event Outlook/Teams + invités) sont préservés. C'est l'intérêt principal face à l'ancien contournement *delete + recreate*, qui supprimait l'événement Outlook. Merci @Antoine-Engibex pour le signalement et la proposition détaillée.

### Fixed

- **`PATCH /actions/{id}` renvoyait `405 Method Not Allowed`** ([#125](https://github.com/fauguste/boondmanager-mcp-server/issues/125)) : l'endpoint des actions n'accepte que `PUT` (vérifié en réel ; `bodyPut.json` documenté côté RAML). Le nouvel outil utilise `PUT` directement.

## [2.6.3] - 2026-06-19

Suite de la correction d'`boond_opportunities_create`/`update` : exposition des champs métier manquants et correction du `405` à la mise à jour ([#124](https://github.com/fauguste/boondmanager-mcp-server/issues/124)). Aucun changement de catalogue — toujours **175 outils, 11 prompts, 22 ressources**.

### Fixed

- **`boond_opportunities_update` renvoyait systématiquement `405 Method Not Allowed` (PATCH /opportunities/{id})** ([#124](https://github.com/fauguste/boondmanager-mcp-server/issues/124)) : l'API BoondManager n'accepte pas `PATCH` sur la ressource de base. La mise à jour cible désormais `PUT /opportunities/{id}/information` (endpoint documenté dans la RAML). Le corps reste partiel — seuls les champs fournis sont envoyés. Le `crud-factory` gagne une option `pathSuffix` pour router une mise à jour vers une sous-ressource.
- **`note` ne renseignait pas la description de l'opportunité** ([#124](https://github.com/fauguste/boondmanager-mcp-server/issues/124)) : l'API n'a pas d'attribut `note` ; le paramètre était silencieusement ignoré et `description` restait vide. `note` est désormais mappé sur `/data/attributes/description`.

### Added

- **`boond_opportunities_create` / `boond_opportunities_update` exposent les champs métier principaux** ([#124](https://github.com/fauguste/boondmanager-mcp-server/issues/124)), mappés sur les attributs/relations exacts de la RAML :
  - Attributs : `typeOf` (type d'opportunité, dictionnaire `setting.typeOf.project`), `criteria` (critères / compétences recherchées — alimente le matching de `boond_workflow_candidats_pour_opportunite`), `expertiseArea` (dictionnaire `setting.expertiseArea`), `turnoverEstimatedExcludingTax` (CA estimé HT).
  - Relations : `poleId` (pole), `hrManagerId` (resource), `mainManagerId` (resource), `agencyId` (agency) — en complément de `companyId`/`contactId`.

## [2.6.2] - 2026-06-18

Correctif de l'outil `boond_opportunities_create` (et `boond_opportunities_update`) qui échouait systématiquement. Aucun changement de catalogue — toujours **175 outils, 11 prompts, 22 ressources**.

### Fixed

- **`boond_opportunities_create` renvoyait toujours `422 — 1017 Missing required attribute /data/attributes/title`** ([#113](https://github.com/fauguste/boondmanager-mcp-server/issues/113)) : le champ `name` du schéma était transmis tel quel dans les attributs JSON:API, alors que l'API BoondManager attend le titre de l'opportunité sous `/data/attributes/title`. L'attribut `title` n'était donc jamais envoyé et la création échouait quel que soit l'input. Le handler mappe désormais `name` → `title` à la création et à la mise à jour (`boond_opportunities_update`). Lors d'un update, `title` reste omis si `name` n'est pas fourni, donc le titre existant n'est pas écrasé.

## [2.6.1] - 2026-06-15

Correctif de packaging : le bundle `.mcpb` passe de ~40 Mo à ~3 Mo et redevient installable sur les hôtes qui appliquent une limite de taille (Claude Cowork / Claude Desktop). Aucun changement de comportement des outils — toujours **175 outils, 11 prompts, 22 ressources**.

### Fixed

- **`.mcpb` de ~40 Mo silencieusement rejeté à l'installation** : la CI packageait le bundle après un `npm ci` complet, embarquant toutes les devDependencies dans `node_modules` (vitest, typescript, eslint, rolldown, lightningcss…) — inutiles au runtime mais ~37 Mo de poids mort. La release `release.yml` exécute désormais `npm prune --omit=dev` (après `npm publish`, car `prepublishOnly` relance `tsc`) avant `mcpb pack` ; le bundle tombe à ~3 Mo.
- **`pino-pretty` déclaré en devDependency alors qu'il est requis au runtime** : `src/services/logger.ts` charge `pino-pretty` comme transport par défaut (sauf `LOG_FORMAT=json` ou `NODE_ENV=production`). En devDependency, il manquait dès qu'on n'embarquait pas tout le `node_modules` — donc le bundle allégé **et** le package npm (`npx boondmanager-mcp-server` chez un consommateur) crashaient au démarrage. Déplacé en `dependencies`.

### Changed

- `.mcpbignore` étendu pour exclure du `node_modules` embarqué les artefacts inutiles au runtime (`*.map`, `*.md`, dossiers `test/`/`tests/`/`__tests__/`/`examples/`).
- Hook `prepare` rendu tolérant (`husky || true`) pour qu'un cycle npm déclenché par l'hôte n'échoue pas en l'absence de `.git`.

## [2.6.0] - 2026-06-15

Les 5 outils de reporting acceptent enfin leurs vrais filtres par endpoint — une requête « filtrée » ne renvoie plus tout le périmètre autorisé. Merci @Antoine-Engibex pour la contribution.

### Fixed

- **Filtres des 5 outils de reporting silencieusement ignorés** (#110) : `boond_reporting_companies/projects/resources/synthesis/production_plans` ne transmettaient que `startDate`/`endDate`/`keywords`/`page`/`pageSize` — tout autre `queryParameter` de la RAML était abandonné, donc un reporting « filtré » renvoyait l'intégralité du périmètre autorisé (même classe de bug que les filtres de positionnements corrigés en #107). Chaque endpoint reçoit désormais un schéma Zod `.strict()` dédié, modelé sur sa `search.raml` :
  - companies : `companiesStates`, `companies[]`, `maxCompanies`, `showPercentage` (+ dates requises)
  - projects : `projectTypes`, `projectStates`, `maxProjects`, `resources`/`projects`/`contacts`/`companies[]`
  - resources : `reportingCategory`, `resourceTypes`, `resourceStates`, `period`, `maxResources`, ids d'entités
  - synthesis : `reportingType`, `reportingCategory`, `period`, `compareIndicators` (+ `startDate` requis)
  - production-plans : `positioningStates`, `positioningPeriod`, `showContracts` (+ dates requises)

  Tous exposent en plus les filtres de périmètre partagés (`perimeterDynamic`/`perimeterManagers`/`perimeterAgencies`/`perimeterPoles`/`perimeterBusinessUnits`/`narrowPerimeter`, `periodDynamic`). Les schémas restant `.strict()`, un mauvais nom de filtre (ex. `agencies` au lieu de `perimeterAgencies`) est rejeté plutôt que silencieusement ignoré. Aucun nouvel outil (toujours **175**), catalogue inchangé.

### Changed

- Montée de versions des dépendances : image de base Node Docker (#112) et groupe de dev-dependencies (#111, 4 mises à jour).

## [2.5.0] - 2026-06-12

Les positionnements deviennent pleinement pilotables (lecture réparée, mise à jour d'état, actions liées), et les instances aux dictionnaires personnalisés peuvent déclarer leurs libellés. Merci @Antoine-Engibex pour les quatre contributions de cette version.

### Added

- **`boond_positionings_update`** (#108) : mise à jour d'un positionnement via `PUT /positionings/{id}` — état (`state`), motif (`stateReasonTypeOf`/`stateReasonDetail`, repliés en `stateReason {typeOf, detail}`), dates et commentaires. Permet de faire avancer un positionnement dans le pipeline (Positionned → CF Sent → RQ → Won…). Registration dédiée car l'API exige un PUT là où la crud-factory émet un PATCH ; contrat identique à la factory (annotations, `MutationOutputSchema`, `structuredContent {id, type}`). Le serveur expose désormais **175 outils**.
- **Libellés de dictionnaire personnalisés** via `BOOND_DICTIONARY_OVERRIDES` (#105) : variable optionnelle (JSON inline ou chemin de fichier) déclarant le mapping label → ID par section (`action`/`state`) et par entité, pour les instances BoondManager dont les libellés sont personnalisés. Quand elle est configurée : `boond_actions_create` accepte un libellé pour `typeOf` (résolu selon l'entité `dependsOn`, erreur explicite avec les libellés disponibles si inconnu), les champs `state` des create/update (candidates, resources, companies, opportunities, projects) acceptent un libellé, les descriptions d'outils sont enrichies des tables label=ID, et une ressource MCP `boond://dictionary/overrides` expose la config. Fail-open (config absente/invalide → warn + comportement historique), résolution insensible à la casse. Exposée dans `user_config` du manifest MCPB ; documentation : `docs/dictionary-overrides.md`. Sans la variable, comportement inchangé à l'octet près.

### Fixed

- **Onglets tronqués au premier élément** (#107) : les outils d'onglets (ex. `boond_resources_positionings`, `boond_candidates_actions`) ne montraient que le premier élément des listes (`formatDetailResponse` ne lisait que `data[0]`). Nouveau formateur `formatTabResponse` (tableau → « N élément(s) » + toutes les entités, avec la troncature habituelle) appliqué aux boucles d'onglets des 6 entités principales.
- **Filtres de `boond_positionings_search` silencieusement ignorés** (#107) : `GET /positionings` filtre par références dans `keywords` (`AO<id>`, `CAND<id>`, `COMP<id>`, `CSOC<id>`, `CCON<id>`, `PROD<id>`), pas par paramètres dédiés — une recherche « filtrée » renvoyait toute la base. Le handler convertit désormais `candidateId`/`resourceId`/`opportunityId`/`companyId`/`contactId`/`productId` en tokens keywords ; `projectId` est retiré (aucun équivalent API, il n'a jamais filtré).
- **Actions liées à un positionnement impossibles à créer** (#106) : l'API rejette `POST /actions` en 422 « 1002 - Wrong or missing attribute (/data/relationships/positioning) » pour certains types d'action (ex. entretiens « RQ »), relation non documentée dans le schéma officiel. `boond_actions_create` accepte un `positioningId` optionnel et envoie la relation `positioning` correspondante ; sans lui, payload inchangé.

### Changed

- Comptes du catalogue alignés partout (README, manifests, CLAUDE.md) : **175 outils, 11 prompts, 22 ressources, 38 domaines**.

## [2.4.0] - 2026-06-10

Six évolutions produit : documents/CV, sorties structurées, confirmation des suppressions, économie de tokens, healthcheck HTTP, et réparation du moniteur d'API.

### Added

- **Domaine `documents`** (`src/tools/documents.ts`) — 3 outils :
  - `boond_documents_get` : télécharge un document (CV de candidat/ressource, justificatif, contrat…) et le retourne en ressource MCP embarquée (base64 pour les binaires, texte brut pour les fichiers texte, plafond 5 Mo). Les IDs se trouvent dans les onglets des entités (ex. `boond_candidates_information` → relations `resumes`/`files`).
  - `boond_documents_create` : téléversement **par URL uniquement** (`fileUrl` — BoondManager télécharge le fichier côté serveur, le serveur MCP ne lit jamais de fichier local), avec option `parsing` (analyse IA du CV pour `candidateResume`).
  - `boond_documents_delete` : via la factory (confirmation + sortie structurée).
  - Nouvelles primitives client : `apiDownload()` (binaire) et `apiUploadForm()` (multipart) dans `boond-client.ts`.
- **Sorties structurées MCP** (`outputSchema` + `structuredContent`) sur les outils de la crud-factory : `search` retourne `{ total, count, items: [{id, type, summary|attributes}] }` (compact — jamais les ressources JSON:API complètes), `create`/`update` retournent `{ id, type }`, `delete` retourne `{ id, deleted, reason? }`. Les outils `get` restent volontairement texte seul (leur texte est déjà le JSON complet — le dupliquer doublerait la charge).
- **Confirmation des suppressions par élicitation MCP** (spec 2025-06-18) : chaque `boond_*_delete` demande confirmation à l'utilisateur quand le client déclare la capacité `elicitation`. Refus/annulation → suppression avortée. Clients sans la capacité (ou échec du round-trip) → comportement historique. Opt-out : `BOOND_MCP_CONFIRM_DELETE=0` (toggle `confirm_delete` dans le manifest MCPB). Les 8 deletes hors factory (absences, actions, expenses, invoices, orders, positionings, purchases, références de ressources) ont été alignés.
- **Paramètre `fields` sur les 6 recherches principales** (resources, candidates, contacts, companies, opportunities, projects) : projection côté client des attributs affichés par résultat (ex. `fields: ["title","updateDate"]`) — réduit fortement la consommation de contexte sur les grandes pages. Jamais transmis à l'API.
- **`GET /healthz` sur le transport HTTP** : sonde de vivacité non authentifiée (exemptée de la validation Host pour que les probes Docker/K8s passent), retourne `{ status, version, mode, sessions }`. Le `HEALTHCHECK` de l'image Docker l'utilise désormais.

### Fixed

- **Moniteur d'API réparé** (`.github/scripts/api-monitor.mjs`) : le scraping HTML de la page d'index RAML n'a jamais fonctionné (403 WAF — le snapshot restait à 0 endpoint). Le moniteur sonde désormais les fichiers RAML bruts (accessibles statiquement, 152 fichiers sur 50 domaines), hashe leur contenu et diffe contre le snapshot. Zéro dépendance npm (fetch natif — le job a un token issues/PR, il n'exécute plus de code tiers). Le snapshot n'est réécrit que si le contenu change (plus de PR hebdomadaire vide), et un échec réseau sur un fichier connu saute le diff au lieu de générer de fausses suppressions.

## [2.3.0] - 2026-06-10

Durcissement de sécurité issu d'un audit complet (code applicatif, transport HTTP, chaîne d'approvisionnement CI/CD).

### Security

- **Validation des identifiants d'entité** (`src/schemas/index.ts`, `src/services/boond-client.ts`) : les `id` sont désormais strictement numériques et un garde-fou centralisé (`assertSafeApiPath`) rejette toute traversée de chemin (`..`), injection de query (`?`/`#`) ou encodage suspect (`%`/`\`) avant la construction de l'URL. Empêche le contournement du filtre d'accès par domaine via un `id` du type `../invoices/5`.
- **Limite de taille du corps de requête HTTP** (`src/transports/http.ts`) : pré-check `Content-Length` + garde en streaming à 1 Mio, réponse `413`. Borne la mémoire qu'une requête authentifiée peut forcer à bufferiser.
- **Plafond de sessions en mode stateful** (`MCP_HTTP_MAX_SESSIONS`, défaut `1000`) : nouvelles `initialize` rejetées en `503` une fois le plafond atteint (après un balayage des sessions inactives). Évite l'épuisement mémoire par création illimitée de sessions.
- **Validation de l'en-tête Host durcie** : un `*` dans `MCP_HTTP_ALLOWED_HOSTS` ne désactive la validation que s'il est la **seule** entrée ; mêlé à de vrais hôtes il est ignoré (avec avertissement) plutôt que d'ouvrir à tous.
- **JWT à expiration optionnelle** (`BOOND_JWT_TTL_SECONDS`) : régénère le JWT par requête avec des claims `iat`/`exp` pour qu'un token fuité ne soit pas rejouable indéfiniment. Désactivé par défaut (comportement historique préservé).
- **Chaîne d'approvisionnement CI/CD** :
  - Toutes les GitHub Actions tierces (et `actions/*`) épinglées par SHA de commit (Dependabot maintient les pins).
  - `mcp-publisher` épinglé en version + vérification du checksum SHA-256 avant exécution (remplace un téléchargement `latest` non vérifié exécuté avec des droits d'écriture).
  - `@anthropic-ai/mcpb` épinglé en version (`ci.yml`, `release.yml`).
  - Image Docker de base épinglée par digest d'index multi-arch (`Dockerfile`).
  - `release.yml` : `persist-credentials: false` au checkout (le job ne pousse pas via git).
  - `api-monitor.yml` : dépendances npm épinglées + `--ignore-scripts`, dépendance inutilisée retirée, mise à jour du snapshot via **PR** au lieu d'un push direct sur `main`, contenu scrapé échappé avant insertion dans l'issue.
- **Vulnérabilités de dépendances** : `hono` et `brace-expansion` (transitives) mises à jour — `npm audit` revient à zéro vulnérabilité.

### Removed

- Fichiers de travail temporaires sous `.github/` (`GIT_COMMANDS.sh`, `COMMIT_MESSAGE.txt`, etc.) et stanza Dependabot `pip` sans manifeste Python.

## [2.2.0] - 2026-06-08

Restriction d'accès configurable par variables d'environnement : limiter les domaines exposés et/ou bloquer les écritures, sans modifier le code.

### Added

- **Filtrage par domaine et par opération** (`src/config/access-policy.ts`). Quatre variables, toutes optionnelles (absentes = surface complète, comportement historique) :
  - `BOOND_MCP_DOMAINS` : liste blanche de domaines (CSV). Tirets ou underscores acceptés.
  - `BOOND_MCP_EXCLUDE_DOMAINS` : liste noire (CSV), appliquée après la liste blanche (la liste noire l'emporte).
  - `BOOND_MCP_OPERATIONS` : opérations autorisées (CSV) parmi `read,create,update,delete`. Prioritaire sur le raccourci ci-dessous.
  - `BOOND_MCP_READ_ONLY` : raccourci booléen (`1`/`true`/`yes`) equivalent a `BOOND_MCP_OPERATIONS=read`.
- **Cohérence prompts / workflow-tools** : chaque prompt déclare les domaines qu'il orchestre (`domains[]`) ; un prompt et son outil miroir `boond_workflow_*` sont coupés ensemble dès qu'un de ces domaines est filtré, pour qu'aucun runbook ne pointe vers un outil absent.
- **Exposition côté MCPB** : les quatre options sont disponibles dans `user_config` de `manifest.json` (toggles dans l'UI Claude Desktop).
- **Documentation dédiée** : `docs/access-control.md` (règles de résolution, exemples, et avertissement de sécurité).

### Changed

- `REGISTERED_DOMAINS` déplacé dans `src/constants.ts` ; nouveau `TOOL_REGISTRARS` exporté depuis `src/server.ts` couplant chaque domaine à sa fonction d'enregistrement. La détection de domaine ne repose plus sur une analyse du nom d'outil (plus de faux positif entre `invoices` et `provider-invoices`). Le générateur de `TOOLS.md` réutilise cette liste unique.

### Why

Réduire la surface exposée au modèle économise des tokens de contexte et sert de garde-fou contre les actions accidentelles. Ce filtre n'est pas une frontière de sécurité dure : les droits du compte BoondManager restent la vraie barrière. Le filtre vit dans `createMcpServer` (signatures de policy optionnelles), donc `TOOLS.md` n'est jamais impacté et le drift-check CI reste vert.

## [2.1.1] - 2026-06-08

Correctif de la création d'action (`boond_actions_create`), alignée sur les exigences réelles de l'API BoondManager, plus mises à jour de dépendances.

### Fixed

- **Création d'action — relation `dependsOn` obligatoire** (`src/tools/actions.ts`, `src/schemas/index.ts`) : l'API `POST /actions` exige une relation polymorphe `dependsOn` pointant vers l'entité à laquelle l'action est rattachée (sinon 422 « Missing required relationship »). Le tool envoie désormais cette relation à partir du premier identifiant fourni parmi `contactId`, `candidateId`, `resourceId`, `opportunityId` ou `projectId`, et renvoie une erreur explicite si aucun n'est présent. `companyId` n'est accepté qu'en complément d'un `contactId` (une action ne peut pas être rattachée directement à une société).
- **`ActionCreateSchema` aligné sur l'API** : `typeOf` devient un ID numérique de dictionnaire (`setting.action.*`, via `boond_application_dictionary`) au lieu d'une chaîne libre ; les attributs sont `title` / `text` (et non `subject` / `content`) ; ajout de `opportunityId` et `projectId` comme cibles de rattachement ; dates au format ISO avec timezone.

### Changed

- **Dépendances** : `hono` 4.12.18 → 4.12.23 (#93), bumps des dev-dependencies (`@types/node`, `typescript-eslint`, …) (#90, #92, #97), `peter-evans/dockerhub-description` v4 → v5 (#89), image Docker de base `node` 22-alpine → 26-alpine (#88).
- **CI** : ajout de Node 24 à la matrice de tests (#91).

## [2.1.0] - 2026-05-27

Mécanisme de notification de mise à jour pour les installations `.mcpb` dans Claude Desktop (et tous les autres canaux : stdio CLI, transport HTTP, conteneur Docker).

### Added

- **Notification de version au démarrage** (`src/services/update-checker.ts`) : au boot, le serveur interroge `https://registry.npmjs.org/boondmanager-mcp-server/latest` (timeout 3s) et, si une release plus récente que la version locale existe, émet un log `warn` structuré (`event: "update_available"`, current, latest, url) via le logger pino central. Claude Desktop capture stderr dans son panneau Developer logs, où la notification est visible. L'utilisateur télécharge ensuite le nouveau `.mcpb` manuellement depuis GitHub Releases. Fire-and-forget : ne bloque jamais le boot, fail-silent sur erreur réseau / 4xx-5xx / JSON malformé / semver invalide. Actif sur les deux transports (stdio + HTTP).
- **Opt-out** : `BOOND_DISABLE_UPDATE_CHECK=1` (ou `true` / `yes`) désactive entièrement le check. Pour les environnements air-gapped, CI, ou tout déploiement où l'appel sortant vers npm est indésirable.

### Why

MCPB 0.3 n'expose aucun champ `update_url` et l'auto-update natif de Claude Desktop ne s'applique qu'aux extensions du répertoire curaté Anthropic. Pour les `.mcpb` tiers distribués via GitHub Releases, la notification stderr est l'équivalent pratique le plus proche — l'utilisateur sait qu'une nouvelle version existe sans avoir à surveiller le repo.

## [2.0.1] - 2026-05-25

Patch de publication : synchronisation automatique de la description Docker Hub.

### Added

- **README-docker.md dédié** (10 438 chars, sous la limite Docker Hub 25k) focalisé sur l'usage Docker : pull/run, OAuth2 protected resource, env vars HTTP, exemples compose, reverse proxy, healthcheck, multi-arch, provenance/SBOM. Remplace le README principal (31k chars, trop long) pour le champ "Overview" Docker Hub.
- **Sync automatique Docker Hub** dans `release.yml` : nouveau step `peter-evans/dockerhub-description@v4` après le push de l'image, qui sync `README-docker.md` → champ "Overview" + `short-description` depuis la description GitHub du repo. Skip prereleases + forks sans `DOCKERHUB_TOKEN`. `enable-url-completion: true` réécrit les liens relatifs en absolus vers GitHub raw (badges fonctionnent).

### Changed

- **Scope requis `DOCKERHUB_TOKEN`** : documentation clarifiée — le token doit avoir **Read, Write, Delete** (pas "Public Repo Read-only") pour pusher la description (write-only operation).

## [2.0.0] - 2026-05-23

> **Promotion de [`2.0.0-alpha`](#200-alpha---2026-05-21) en stable** apres smoke test reel : conteneur Docker pull/run depuis Docker Hub, discovery `/.well-known/oauth-protected-resource` + 401 challenge `WWW-Authenticate` verifies, rejet du scheme non-Bearer confirme, handshake MCP `initialize` traverse end-to-end (serverInfo `2.0.0-alpha`, protocol `2025-06-18`).

Aucun changement de code par rapport a 2.0.0-alpha. Seule difference : README mis a jour (badges Docker Hub + GHCR, section *Docker (image officielle)* qui liste les deux registres miroirs avec leurs liens, note sur le scoping des tags de prerelease). Pour le contenu fonctionnel de la 2.x, voir l'entree 2.0.0-alpha ci-dessous.

### Migration depuis 1.x

- **Transport stdio** : aucune action. JWT / BasicAuth via env vars (`BOOND_USER_TOKEN` + `BOOND_CLIENT_TOKEN` + `BOOND_CLIENT_KEY`, ou `BOOND_API_TOKEN`, ou `BOOND_USER` + `BOOND_PASSWORD`) fonctionnent comme avant.
- **Transport HTTP** : breaking. Si tu utilisais `MCP_HTTP_BEARER_TOKEN` comme shared secret transport-level, supprime-le — il a disparu (il est remplace par l'OAuth Bearer per-user porte par chaque requete). Si tu publiais des credentials Boond cote serveur (env vars JWT/BasicAuth sur le conteneur HTTP), supprime-les egalement — le serveur n'en a plus besoin. A la place : enregistre une App OAuth2 dans BoondManager (*Administration -> Apps -> Security*) et configure ton client MCP pour qu'il fasse la danse OAuth contre Boond, le serveur ne fait que forwarder le Bearer. Procedure complete dans `docs/oauth.md`.

## [2.0.0-alpha] - 2026-05-21

> **Breaking change majeur** : le transport HTTP passe d'une auth shared-secret + JWT cote serveur a une auth OAuth2 *protected resource* (le Bearer token est porte par chaque requete MCP). Pas de migration possible — c'est une nouvelle architecture, d'ou le bump majeur. Le transport stdio reste inchange. Voir `docs/oauth.md` pour la procedure complete.

### Added

- **OAuth2 protected resource sur le transport HTTP.** Le serveur HTTP devient un *protected resource* (spec MCP Authorization 2025-06-18 + RFC 9728) : **aucun secret n'est detenu cote serveur** (pas de `client_secret`, pas de refresh token, pas de stockage utilisateur). Chaque requete MCP doit porter `Authorization: Bearer <boond_access_token>` ; le serveur transmet le token verbatim a BoondManager. Le **client MCP** (Claude Desktop, Claude Code, gateway…) execute la danse OAuth contre BoondManager directement et gere son propre refresh. Multi-tenant par construction : chaque utilisateur agit sous sa propre identite Boond (audit log preserve).
- **Discovery RFC 9728** : nouvel endpoint public `/.well-known/oauth-protected-resource` (et son variant path-suffixe `…/{MCP_HTTP_PATH}` per §3.2) qui annonce `resource`, `authorization_servers`, `bearer_methods_supported`, et `scopes_supported`. Les 401 emettent un challenge `WWW-Authenticate: Bearer realm="…", resource_metadata="…"` permettant aux clients MCP conformes de decouvrir automatiquement l'authorization server BoondManager.
- **Provider d'auth dynamique** dans `boond-client` (`initClientWithAuth()` + `oauthContextAuth`) : resolution de l'en-tête par requete via `AsyncLocalStorage`, qui isole les Bearer tokens entre utilisateurs concurrents sur la meme instance HTTP.
- **Packaging Docker** entierement stateless (HTTP+OAuth2) : `Dockerfile` sans volume, `docker-compose.yml` reduit a un seul service, `.env.example` qui ne contient que des variables optionnelles. Plus de profile `bootstrap`, plus de credentials a persister. L'healthcheck cible le endpoint de discovery (200 sans auth).
- **Publication Docker dual-registry.** Le workflow `release.yml` pousse maintenant l'image multi-arch a la fois sur GHCR (`ghcr.io/fauguste/boondmanager-mcp-server`) et sur Docker Hub (`docker.io/{DOCKERHUB_USERNAME}/boondmanager-mcp-server`), avec les memes tags `:X.Y.Z` / `:X.Y` / `:X` / `:latest`. La publication Docker Hub est conditionnee a la presence du secret `DOCKERHUB_TOKEN`, pour que les forks sans configuration ne fassent pas echouer le release.
- **Nouveau workflow manuel `.github/workflows/docker-publish.yml`** (`workflow_dispatch`) pour pousser un tag ad-hoc (RC, branche feature, re-publication) sur les deux registries sans re-couper de release npm. Inputs : `tag`, `ref` (git ref), `platforms`, `push_latest`.
- Documentation complete : `docs/oauth.md` reecrit avec le bon modele (client-side OAuth, server passthrough, discovery), section *Authentication* de `CLAUDE.md`, section HTTP du README.

### Changed

- **`BoondConfig` passe a un `BoondAuthProvider` async** (resolution per-request) ; `initClient()` (stdio) reste inchange du point de vue API. Stdio garde les 3 methodes JWT / BasicAuth existantes (`BOOND_USER_TOKEN`+`CLIENT_TOKEN`+`CLIENT_KEY`, `BOOND_API_TOKEN`, `BOOND_USER`+`PASSWORD`).
- **Nouvelle variable `MCP_HTTP_PUBLIC_URL`** pour annoncer la bonne URL externe derriere un reverse proxy.

### Removed

- **`MCP_HTTP_BEARER_TOKEN`** : superflu — l'auth est portee par le Bearer OAuth2 du user, pas par un secret partage cote transport.
- **CLI `boondmanager-mcp-oauth-login`** + bin + script `oauth:login` : plus de bootstrap serveur, le client fait la danse OAuth directement.

### Tests

- **+34 tests** (`src/services/oauth.test.ts` reecrit : 25 tests sur l'extraction Bearer, l'AsyncLocalStorage, la metadata RFC 9728 ; nouveau bloc `oauthContextAuth` dans `boond-client.test.ts` qui couvre l'isolation multi-tenant concurrente ; +6 tests d'integration HTTP couvrant 401+challenge, discovery sur les deux variants, override de l'authorization server). **471 tests passants** au total.

## [1.9.1] - 2026-05-20

Patch correctif sur les trois outils `boond_resources_reference_{create,update,delete}` introduits en 1.9.0. La spec d'origine (issue #79) supposait des endpoints REST autonomes (`POST /resources/{id}/references`, `PUT /references/{id}`, `DELETE /references/{id}`) — sondage live de l'API : aucun de ces endpoints n'existe. Les références sont **embarquées** dans le DT (sous-objet `attributes.references[]` de `/resources/{id}/technical-data`), donc tout le CRUD passe par un `PUT /resources/{id}/technical-data` avec la liste complète à jour.

### Corrigé

- **`boond_resources_reference_create`** (`src/tools/resources.ts`, `src/schemas/index.ts`) — GET DT courant, append de la nouvelle référence, PUT de la liste complète. `description` devient requis côté schéma : sans, l'API renvoie `1017 - Missing required attribute`.
- **`boond_resources_reference_update`** — requiert désormais `resourceId` en plus de `referenceId` (le tool doit fetch le DT pour patcher). Read-modify-write : GET, localise la référence par id, patch uniquement les champs fournis, PUT. Si l'id n'est pas trouvé, retourne `isError: true` avec la liste des ids existants au lieu de laisser passer un 404 opaque.
- **`boond_resources_reference_delete`** — même pattern read-modify-write, ref filtrée par id. Requiert aussi `resourceId`.
- **Sanitization `normalizeReferenceForApi`** (exportée) — l'API Boond renvoie `""` sur GET pour les dates vides mais **rejette `""` en PUT** (`1002 - Wrong or missing attribute`). Sans normalisation, un PUT qui ré-émet la liste existante échoue sur chaque référence ayant des dates non remplies. Strip les valeurs `null` / `undefined` / `""` de chaque référence avant l'envoi.
- **Schéma dates** — `startMonth` / `endMonth` coerces vers int 1..12, `startYear` / `endYear` vers int 4 chiffres. L'API rejette explicitement `"05"` (`1002`) — accepte int `5` ou string `"5"`.

### Tests

- **+2 tests** dans `src/tools/resources.test.ts` couvrant `isError: true` quand l'id de référence est introuvable (sur update et delete). **442 tests passants** (vs 440 en 1.9.0).
- **Validé live** sur Damien FRANCES (#36639, 7 références) : `reference_update` a rempli `startMonth: 5 / startYear: 2024 / endMonth: 1 / endYear: 2026` sur la référence Silamir Group, les 6 autres références préservées intactes, title/company/description de la référence patchée non touchés.

## [1.9.0] - 2026-05-20

Le dossier technique (DT) d'une ressource passe en écriture. Jusqu'ici, `boond_resources_technical_data` permettait seulement de lire (compétences, outils, langues, expertises, références), et la seule route d'update côté ressources (`boond_resources_update`) ne couvrait que les champs d'identité. Cas d'usage déclencheur : le formulaire Google Forms envoyé aux consultants Silamir doit pouvoir réinjecter en masse les compétences/expériences déclarées sans saisie manuelle ressource par ressource.

### Ajouté

- **`boond_resources_technical_data_update`** (`src/tools/resources.ts`, `src/schemas/index.ts`) — `PUT /resources/{id}/technical-data`. Deux modes :
  - `mode: "merge"` (défaut, recommandé pour automation) — enrichit sans rien écraser : `skills` (CSV) dédupliquées en case-insensitive avec préservation du casing existant ; `tools` / `languages` ajoutés uniquement si le slug/la langue est nouveau (les niveaux existants ne sont **jamais** écrasés) ; `expertiseAreas` / `activityAreas` / `diplomas` unionnés ; `title` / `summary` / `training` / `experience` ne sont remplis QUE si actuellement vides. Si rien ne change, l'outil court-circuite sans PUT.
  - `mode: "replace"` — remplace intégralement chaque champ fourni.
  Les clés absentes de l'appel ne sont jamais émises dans la requête → garde-fou contre l'écrasement implicite d'une valeur existante par `""`.
- **`boond_resources_reference_create`** — `POST /resources/{id}/references`. Crée une expérience professionnelle rattachée au DT (champs requis : `resourceId`, `title`, `company`).
- **`boond_resources_reference_update`** — `PUT /references/{id}`. Met à jour une référence existante ; seuls les champs explicitement fournis sont envoyés à l'API (cas d'usage type : ajouter `startMonth`/`startYear`/`endMonth`/`endYear` sans toucher au titre ni à la description).
- **`boond_resources_reference_delete`** — `DELETE /references/{id}`, flag `destructiveHint`.

Le helper `mergeTechnicalData` est exporté pour les tests unitaires. Catalogue auto-régénéré : 167 → **171 outils**.

Closes #79.

### Tests

- **+15 tests dans `src/tools/resources.test.ts`** (registration, annotations, handlers `technical_data_update` / `reference_create` / `reference_update` / `reference_delete`) + 7 tests isolés du merge couvrant : skills CSV case-insensitive, niveau d'outil/langue préservé sur entrée existante, scalaires non écrasés quand déjà remplis, dédup string-arrays. **440 tests passants** (vs 425 en 1.8.2).
- **Validé en live** sur le profil de l'auteur contre `https://ui.boondmanager.com/api` : lecture DT, PUT merge ajoutant un skill + un diplôme de test (les 2 diplômes existants et les 3 outils restent intacts), rollback ramenant le DT à l'état initial.

## [1.8.2] - 2026-05-08

Correction d'authentification : le client n'arrivait plus à se connecter à BoondManager via la méthode JWT (auto-construit ou pré-construit). L'API renvoyait `422 - Signature verification failed (parameter: jwt)` à chaque requête. Cause : le JWT était envoyé dans `Authorization: Bearer …`, alors que la spec officielle BoondManager exige le header dédié `X-Jwt-Client-Boondmanager`. Le mode BasicAuth (`BOOND_USER` + `BOOND_PASSWORD`) restait fonctionnel via `Authorization: Basic …`.

### Corrigé

- **Header d'auth JWT** (`src/services/boond-client.ts`, `src/types.ts`) — `initClient()` route désormais le JWT (auto-construit depuis `BOOND_USER_TOKEN` + `BOOND_CLIENT_TOKEN` + `BOOND_CLIENT_KEY`, ou pré-construit via `BOOND_API_TOKEN`) dans le header `X-Jwt-Client-Boondmanager` (constante exportée `JWT_HEADER_NAME`). BasicAuth continue d'utiliser `Authorization: Basic …`. `BoondConfig` passe de `{ baseUrl, authHeader }` à `{ baseUrl, authHeaderName, authHeaderValue }` pour porter le nom du header. Validé contre l'API réelle : `GET /application/current-user` répond désormais `200 OK`.

### Tests

- **+3 tests dans `src/services/boond-client.test.ts`** (`apiRequest auth header routing`) qui pinnent le contrat : JWT auto-construit → `X-Jwt-Client-Boondmanager` (pas d'`Authorization`), `BOOND_API_TOKEN` → idem, BasicAuth → `Authorization: Basic …`. **425 tests passants** (vs 422 en 1.8.1).

## [1.8.1] - 2026-05-04

Durcissement sécurité du transport HTTP et relèvement du plancher SDK pour fermer trois CVE remontées par les scanners marketplace.

### Sécurité

- **SDK MCP : plancher relevé à `^1.29.0`** (`package.json`) — la borne basse `^1.12.1` exposait la bibliothèque à trois avis publiés depuis :
  - `GHSA-345p-7cg4-v4c7` / **CVE-2026-25536** — fuite inter-clients via réutilisation d'instances `server`/`transport` (corrigé en 1.26.0).
  - `GHSA-8r9q-7v3j-jr4g` / **CVE-2026-0621** — ReDoS dans `UriTemplate` sur les patterns explosés (`{/id*}`, `{?tags*}`) (corrigé en 1.25.2).
  - `GHSA-w48q-cv73-mx4w` / **CVE-2025-66414** — la protection DNS rebinding n'était pas activée par défaut (atténué en 1.24.0, mais nécessite une configuration explicite côté serveur custom).
  Le lockfile résolvait déjà 1.29.0, mais la borne basse permettait à un consommateur de retomber sur une version vulnérable. La nouvelle borne ferme ce trou.
- **Validation du `Host` header dans le transport HTTP** (`src/transports/http.ts`) — atténue **CVE-2025-66414** au-delà du SDK lui-même. Quand le serveur écoute sur une interface loopback (`127.0.0.1`, `::1`, `localhost`), seuls les `Host` ∈ `{localhost, 127.0.0.1, [::1]}` sont acceptés ; un site malveillant qui exploiterait un DNS rebinding pour pointer un domaine arbitraire sur le port local du MCP reçoit désormais un `403 Invalid Host`. Sur un bind non-loopback (Docker, gateway), la validation est désactivée par défaut pour ne pas casser les déploiements derrière un reverse proxy ; pour activer une allow-list explicite, configurer `MCP_HTTP_ALLOWED_HOSTS=mcp.example.com,mcp.internal`. `MCP_HTTP_ALLOWED_HOSTS=*` est le bypass explicite documenté.

### Tests

- 6 tests supplémentaires dans `src/transports/http.test.ts` couvrent : parsing de `MCP_HTTP_ALLOWED_HOSTS`, sélection de la liste par défaut selon l'interface bind, opt-out via `*`, rejet d'un `Host` non listé (HTTP 403 avec message `Invalid Host: <name>`), acceptation d'un `Host` listé.

## [1.8.0] - 2026-05-04

Workaround pour les clients MCP qui mishandlent les prompts : 11 nouveaux outils `boond_workflow_*` qui exposent les mêmes runbooks que les prompts existants, mais via la surface `tools/list`.

### Contexte

Symptôme observé sur **claude.ai (Cowork) > menu connecteur > prompt** : après saisie des paramètres et validation, au lieu d'injecter le runbook comme message utilisateur, le client le sérialise comme une pièce jointe virtuelle nommée `{prompt_name}_text` que le modèle tente de `Read` depuis le dossier d'uploads — fichier qui n'existe pas, donc le modèle demande à l'utilisateur de réessayer ou d'attacher le fichier. Bug côté client (la réponse `prompts/get` côté serveur reste conforme à la spec MCP), mais bloquant côté UX.

### Ajouté

- **11 outils `boond_workflow_*`** (`src/tools/workflows.ts`) miroir 1:1 des prompts existants : `synthese_equipe`, `pipeline_commercial`, `factures_a_relancer`, `candidats_pour_opportunite`, `fiche_consultant`, `recap_hebdo`, `staffing_disponible`, `fin_de_mission`, `cartographie_competences`, `cvs_a_mettre_a_jour`, `recherche_profil_competences`. Chaque outil partage **exactement** le `build()` et l'`argsSchema` de son prompt source (export de `PROMPTS` depuis `src/prompts/index.ts`) — pas de duplication. Annotations : `readOnlyHint: true`, `idempotentHint: true`, `openWorldHint: false` (le runbook est synthétisé localement, l'agent l'exécute ensuite via les autres outils Boond).
- **Tests** : `src/tools/workflows.test.ts` (7 tests) — vérifie la parité tool↔prompt sur les noms, le schéma d'arguments, les annotations, et l'égalité `tool.callback({}) === prompt.build({})` pour `synthese_equipe`. Total : **413 tests passants** (vs 406 en 1.7.5).

### Aucune rupture

- Les **11 prompts MCP restent enregistrés** — Claude Desktop / Claude Code continuent de les utiliser comme avant. Les nouveaux outils sont une surface additionnelle, pas un remplacement. Le total monte à **167 outils** (156 + 11 workflows), 11 prompts, 21 ressources. Les 156 outils existants, leurs noms, schémas et annotations sont strictement inchangés.

### Comment l'utiliser dans claude.ai (Cowork)

Plus besoin de passer par le menu prompts : décrire la tâche en langage naturel et le modèle choisit le `boond_workflow_*` correspondant (`« fais-moi la synthèse de l'équipe de Jean Dupont sur le mois en cours »` → `boond_workflow_synthese_equipe`).

## [1.7.5] - 2026-05-04

Tournée de bugfixes après un test bout-en-bout du serveur contre un tenant BoondManager réel : sept outils renvoyaient soit un 422 « 1017 - Missing required attribute » silencieux (paramètre manquant côté schéma), soit un crash JavaScript, soit un message d'erreur opaque. Tous corrigés.

### Corrigé

- **`boond_timesheets_search` — schéma aligné sur l'API** (`src/schemas/index.ts`, `src/tools/timesheets.ts`) — l'endpoint `/times-reports` exige `startMonth` + `endMonth` au format `YYYY-MM` ; le schéma envoyait `startDate`/`endDate` au format `YYYY-MM-DD`. Conséquence : tout appel renvoyait un 422 quels que soient les arguments. Le schéma rejette maintenant les appels sans `startMonth`/`endMonth` (regex `^\d{4}-\d{2}$`) et la description du tool annonce les champs requis.
- **`boond_validations_search` — nouveau schéma RAML-fidèle** (`ValidationSearchSchema`) — `startMonth`/`endMonth` désormais requis (mêmes contraintes qu'au-dessus), plus les filtres officiels `documentTypes` (`absencesReport`/`timesReport`/`expensesReport`), `validationStates` (`waitingForValidation`/`validated`/`rejected`), `resourceTypes`, `validationAlerts`, `keywords` (préfixes `TPS`/`EXP`/`ABS`/`COMP`).
- **`boond_notifications_search` — `category` enforced** (`NotificationSearchSchema`) — l'endpoint refuse toute requête sans le paramètre singulier `category` ∈ {`activity`, `thread`, `corporate`}. Schéma typé en `z.enum`, plus filtres optionnels `state` (`new`/`read`) et `parentType[]`.
- **`boond_reporting_*` — schémas de date par endpoint** (`ReportingDateRequiredSchema` / `ReportingDateOptionalSchema`) — `companies`, `resources`, `synthesis` et `production_plans` exigent `startDate` + `endDate` (YYYY-MM-DD) ; `projects` les accepte mais ne les requiert pas. La factory `registerReportingTools` choisit le schéma adapté par endpoint.
- **`boond_calendars_search` — plus de crash sur réponse non JSON:API** (`src/services/boond-client.ts::formatEntitySummary`) — `/calendars` retourne des items plats `{iso, value, subCalendars}` sans le wrapper `attributes` ; l'ancien formatter accédait à `attributes.firstName` et levait `Cannot read properties of undefined`. Le formatter accepte maintenant les deux formes (avec/sans wrapper) et émet `value` + `ISO:` pour les items dictionnaires.
- **Erreurs API plus actionnables** (`parseBoondErrorBody`) — `errors[].source.parameter` (et `source.pointer` à défaut) est désormais surfacé dans le message. `1017 - Missing required attribute` devient `1017 - Missing required attribute (parameter: startMonth)` — l'agent (humain ou LLM) sait quoi corriger.
- **Détection des blocs Cloudflare WAF** (`formatApiError`) — quand le corps de réponse 4xx est une page de challenge Cloudflare (`<title>Attention Required! | Cloudflare</title>`, `cf-ray`, …), le message d'erreur le signale explicitement (`request blocked by Cloudflare WAF before reaching the API`) au lieu d'afficher le HTML brut suivi du faux indice « the user lacks permission ». Évite les fausses pistes côté debug quand la requête n'a jamais atteint BoondManager.

### Tests

- **+5 tests unitaires** ciblant les fixes : surface de `source.parameter`/`source.pointer` dans `parseBoondErrorBody`, détection des pages de challenge Cloudflare dans `formatApiError`, formatter défensif `formatEntitySummary` sur entités sans wrapper `attributes`, rejet du nouveau `TimesheetSearchSchema` sans `startMonth`/`endMonth` ou en `YYYY-MM-DD`. **406 tests passants** (vs 401 en 1.7.4).

### Aucune rupture côté outils

- Les noms d'outils, le nombre d'outils (156) et les arguments existants des autres tools sont inchangés. Seuls les **paramètres requis** des 4 tools listés ci-dessus changent — mais ces tools renvoyaient un 422 si on ne passait pas ces paramètres, donc tout caller fonctionnel passait déjà l'équivalent (ou n'arrivait pas à utiliser le tool). Le rejet est désormais en amont (schéma Zod) avec un message explicite.

## [1.7.4] - 2026-05-03

Hotfix metadata du bundle `.mcpb` : ajoute la déclaration `prompts_generated: true` au `manifest.json` pour que Claude Desktop accepte les 11 prompts dynamiques.

### Corrigé

- **`manifest.json` — `prompts_generated: true`** — sans cette déclaration, Claude Desktop loggait `[warn] Extension BoondManager MCP Server attempted undeclared prompt: synthese_equipe` à chaque tentative d'attachement de prompt et bloquait l'appel `prompts/get` **côté client** (1 ms après émission, jamais reçu par le serveur). Symptôme côté UI : "Failed to attach prompt. You can try again." Le manifest avait déjà `tools_generated: true` pour les 156 outils générés dynamiquement ; le pendant pour les prompts manquait simplement. Cf. [spec MCPB MANIFEST.md](https://github.com/anthropics/mcpb/blob/main/MANIFEST.md) — un client conforme "should only look for tools/prompts present in the manifest.json" sauf si les flags `*_generated: true` sont posés.

### Aucune rupture

- Aucun changement de code (TypeScript inchangé). Seuls `manifest.json`, `package.json`, `server.json` et `package-lock.json` sont touchés. **Tous les utilisateurs ayant installé un `.mcpb` v1.7.3 ou antérieur doivent réinstaller** pour pouvoir attacher les prompts (`synthese_equipe`, `pipeline_commercial`, `staffing_disponible`, etc.) dans Claude Desktop.

## [1.7.3] - 2026-05-03

Hotfix critique de l'outil `boond_application_dictionary` et des ressources `boond://dictionary/*` : depuis l'origine, ces deux surfaces appelaient un endpoint qui n'existe pas (`/application/dictionaries/{slug}`, pluriel) et retournaient systématiquement un **404 BoondManager**, ce qui bloquait notamment l'attachement de ressources dans Claude Desktop ("Failed to attach resource"). L'API officielle expose en réalité un endpoint unique `/application/dictionary` (singulier) qui renvoie l'intégralité des dictionnaires en une seule réponse, structurée en `data.setting.*`, `data.country`, `data.languages`.

### Corrigé

- **Endpoint dictionnaire** — le tool `boond_application_dictionary` et toutes les ressources `boond://dictionary/*` appellent désormais `GET /application/dictionary` (cf. `https://doc.boondmanager.com/api-externe/raml-build/resources/application/dictionary.raml`). Le paramètre `dictionaryType` accepte un **chemin dotté** dans la réponse (`setting.state.resource`, `setting.tool`, `country`, …) au lieu de l'ancien slug pluriel inopérant. Un message d'aide explicite est renvoyé si le chemin n'existe pas (avec rappel : "states/resources" → "setting.state.resource").
- **Ressources MCP recalibrées** — la liste exposée reflète désormais ce qui existe vraiment côté API. Slugs supprimés (404 garanti) : `states/absences`, `typeOf/candidates`, `typeOf/actions`, `typeOf/absences`. Slugs ajoutés (utiles aux prompts staffing/skills) : `tools`, `expertiseAreas`, `experiences`, `activityAreas`, `mobilityAreas`. Total ressources : **21** (vs 20 en 1.7.2).

### Ajouté

- **Cache mémoire du dictionnaire** (`src/services/dictionary.ts`) — la réponse `/application/dictionary` est volumineuse (centaines de Ko) et stable. Elle est désormais récupérée **une seule fois par process** (TTL configurable via `BOOND_DICTIONARY_TTL_MS`, défaut 1h), avec déduplication des appels concurrents (un seul fetch en parallèle pour N reads simultanés au démarrage de session). Erreurs réseau ne polluent pas le cache (le prochain appel re-tente). Tests : `src/services/dictionary.test.ts` couvre cache hit, force-refresh, expiration TTL, dedup concurrent, retry après échec, et résolution de chemin (segments imbriqués, paths inconnus, paths vides). Service exporté `resetDictionaryCacheForTests()` pour les tests qui en ont besoin.

### Aucune rupture

- Les 156 outils, 11 prompts, schémas Zod et endpoints autres que `/application/dictionary` sont strictement inchangés. Côté UX : l'outil `boond_application_dictionary` accepte le même nom de paramètre (`dictionaryType`) — seules les valeurs valides changent (dotté plutôt que slash).

## [1.7.2] - 2026-05-02

Hotfix critique du bundle `.mcpb` (bloquant depuis la 1.6.0) et amélioration ergonomique des prompts (saisie par nom au lieu de l'ID).

### Corrigé

- **`.mcpbignore`** — le pattern `src/` (non ancré) excluait **récursivement** tous les dossiers `src/` du bundle, y compris `node_modules/real-require/src/index.js`. Or `real-require` est une dépendance transitive de **Pino** (logger structuré introduit en 1.6.0) et son `package.json` pointe `main: "src/index.js"` — donc dès que Pino chargeait `real-require` au démarrage, `uncaughtException`, le process MCP mourait juste après avoir répondu à `initialize`. Symptôme côté Claude Desktop : `Server transport closed unexpectedly` immédiatement après la connexion, sans la moindre trace dans `mcp-server-*.log` (l'erreur partait dans `main.log`). Tous les patterns critiques sont désormais ancrés à la racine (`/src/`, `/tsconfig.json`, `/.github/`, `/coverage/`, `/.vscode/`, `/.idea/`, `/.claude/`, `/CLAUDE.md`, `/eslint.config.js`). Les patterns de fichiers (`*.test.ts`, `*.log`, `.env*`, etc.) restent intentionnellement non-ancrés. **Tous les utilisateurs ayant installé un `.mcpb` v1.6.0/1.7.0/1.7.1 sont concernés et doivent mettre à jour.**

### Ajouté

- **Résolution polymorphe ID / nom dans tous les prompts** (`src/prompts/index.ts`) — les arguments `manager_id`, `society_id`, `opportunity_id`, `resource_id`, `agency_id` acceptent désormais soit un ID numérique (comportement antérieur, inchangé), soit un libellé textuel (« Prénom Nom », nom de société, intitulé d'opportunité, nom d'agence). Quand l'entrée n'est pas numérique, le runbook injecte une étape préalable de résolution via le `*_search` correspondant (avec `keywords` + `pageSize: 5`) et utilise un placeholder (`<MANAGER_ID>`, `<SOCIETE_ID>`, …) que le LLM substitue par l'`id` retenu. Si plusieurs candidats matchent, le prompt demande confirmation à l'utilisateur. Couvre les 10 prompts qui prennent une référence d'entité ; `recap_hebdo` est inchangé (pas d'ID en entrée). Tests : 11 nouveaux cas dans `src/prompts/index.test.ts` couvrant chaque prompt + un test négatif vérifiant que les IDs numériques bypassent toujours la résolution. Aucun changement pour les anciens appels qui passaient un ID numérique.

### Aucune rupture

- Les 156 outils, 11 prompts existants, 20 ressources et schémas Zod sont strictement inchangés. Les noms d'arguments des prompts (`manager_id`, etc.) sont préservés — seule la sémantique d'entrée s'élargit.

## [1.7.1] - 2026-05-02

Patch metadata pour finaliser la publication de 1.7.0 sur le **MCP Registry** et **GHCR**. La 1.7.0 a bien été publiée sur **npm** et **GitHub Releases** (`.mcpb` attaché), mais les étapes suivantes du workflow ont échoué — corrigé ici. Aucun changement de comportement côté serveur (mêmes 156 outils, 11 prompts, 20 ressources).

### Corrigé

- `package.json`, `manifest.json`, `server.json` : la `description` introduite en 1.7.0 (`"... 156 tools, 11 prompts, 20 resources across 36 domains for ERP/CRM data"`, 104 caractères) dépassait la limite de **100 caractères** imposée par le MCP Registry (`mcp-publisher` rejet 422 `body.description: expected length <= 100`). Conséquence en 1.7.0 : la publication MCP Registry et la construction de l'image Docker (étapes ultérieures du job) n'avaient pas pu s'exécuter. 1.7.1 raccourcit la description à `"MCP Server for BoondManager API - 156 tools, 11 prompts, 20 resources (ERP/CRM)"` (79 caractères) et republie l'ensemble (npm + GitHub Release + .mcpb + MCP Registry + GHCR).

### Note

- Pour les utilisateurs ayant déjà installé 1.7.0 via npm ou via le bundle Claude Desktop, **aucune action n'est requise** — le code et les outils sont strictement identiques entre 1.7.0 et 1.7.1, seules les chaînes de description des manifestes changent.

## [1.7.0] - 2026-05-02

Release axée sur les **workflows ressources / staffing** et l'**observabilité de l'API BoondManager**. Cinq nouveaux prompts MCP couvrent les usages quotidiens des managers et chargés de staffing, et un système de monitoring hebdomadaire détecte les évolutions de l'API officielle pour anticiper les ruptures côté serveur.

### Ajouté

- **5 nouveaux prompts MCP staffing & compétences** (`src/prompts/index.ts`) — passe de 6 à **11 prompts** pré-orchestrés :
  - `staffing_disponible` — qui est dispo bientôt, avec quelles compétences, sur quel périmètre.
  - `fin_de_mission` — détecte les missions qui se terminent dans les N prochaines semaines pour préparer le re-staffing.
  - `cartographie_competences` — recense les compétences de l'équipe (CV + skills déclarées) et les croise avec un périmètre manager / agence.
  - `cvs_a_mettre_a_jour` — repère les consultants dont le CV est ancien ou incomplet pour un audit qualité.
  - `recherche_profil_competences` — recherche multi-sources (resources + candidates) avec scoping manager / agence et gestion de la disponibilité.
  Chaque prompt utilise les filtres officiels (`perimeterDynamic`, `perimeterManagers`, `available`, `keywordsType: titleSkills`, etc.) — le serveur fournit le runbook, le LLM exécute. Catalogue auto-régénéré dans `TOOLS.md` (11 prompts).
- **Système de monitoring de l'API BoondManager** (`.github/workflows/api-monitor.yml`) — workflow GitHub Actions hebdomadaire (lundis 9h UTC) qui scrappe la documentation officielle (`https://doc.boondmanager.com/api-externe/raml-build/`), compare avec le snapshot précédent (`.github/api-snapshot.json`), et **ouvre une issue GitHub automatiquement** si de nouvelles ressources / paramètres sont détectés. Permet d'anticiper les changements amont avant qu'ils ne cassent les schémas Zod côté serveur. Le workflow dépose aussi des artefacts (snapshot brut + diff) pour audit. Workflow de test (`api-monitor.test.yml`) déclenchable manuellement pour valider le scraper sans bruit dans les issues. Documentation complète dans `.github/API_MONITORING.md`, `.github/ARCHITECTURE.md` et `.github/DEPLOYMENT_CHECKLIST.md`.
- **Script de test local du monitor** (`scripts/test-api-monitor.cjs`) — exécutable hors CI (`npm run api:monitor:test` / `--save`) pour itérer sur le scraper sans pousser à GitHub.

### Corrigé

- **Robustesse du scraper API** (`api-monitor.yml` + `api-monitor.test.yml`) — gestion explicite des HTTP 403 renvoyés par Cloudflare/WAF lors d'exécutions depuis des IPs filtrées. Ajout de headers HTTP réalistes (User-Agent, Accept, Accept-Language) pour traverser la protection, détection du header `cf-ray` pour identifier un blocage Cloudflare, sortie propre avec message informatif au lieu d'un échec silencieux. Timeout passé de 10 s à 30 s pour absorber la latence du site officiel.

### Améliorations internes

- **Documentation README** — section "Prompts" enrichie avec la liste complète des 11 prompts, instructions d'invocation et exemples d'usage côté client MCP.
- **Permissions GitHub Actions explicites** — `api-monitor.test.yml` déclare désormais `permissions: { contents: read }` (alerte CodeQL résolue).
- **Mises à jour de dépendances** (Dependabot, sans rupture) :
  - `actions/checkout@4 → 6`, `actions/upload-artifact@4 → 7`
  - `docker/setup-qemu-action@3 → 4`, `docker/login-action@3 → 4`, `docker/build-push-action@6 → 7`
  - groupe `dev-dependencies` (3 paquets) — TypeScript-eslint et outils de test alignés.

### Aucune rupture

- Les 156 outils, 6 prompts existants, 20 ressources et schémas Zod sont strictement inchangés. Les 5 nouveaux prompts s'ajoutent et n'écrasent rien.
- Le système de monitoring est **purement observationnel** : aucun appel sortant supplémentaire à l'API BoondManager depuis le serveur MCP, aucune dépendance d'exécution ajoutée — tout vit dans `.github/` et `scripts/`.

## [1.6.0] - 2026-04-26

Release axée sur l'**ergonomie développeur, la qualité du code et la robustesse en production**. Ajout du formatage automatique, d'un logger structuré pour l'observabilité, de validations strictes sur les métadonnées MCP, et d'un plafond de pagination pour éviter les requêtes excessives.

### Ajouté

- **Prettier + Husky + lint-staged** — formatage automatique du code (TypeScript, JSON) au commit via pre-commit hooks. Configuration : 2 espaces, single quotes, trailing commas ES5, pas de point-virgule sauf nécessaire. Commandes : `npm run format`, `npm run format:check`.
- **Logger structuré (Pino)** — journalisation structurée avec niveaux configurables (`LOG_LEVEL`: trace/debug/info/warn/error/fatal) et formats (`LOG_FORMAT`: json/pretty). Chaque requête HTTP reçoit un `corrId` (8 hex) pour tracer les appels dans la stack. Utilisé dans le transport HTTP pour loguer les requêtes/réponses et les erreurs. Implementation : `src/services/logger.ts`.
- **Validation des longueurs de descriptions** — tests automatiques (`src/tools/descriptions.test.ts`) qui vérifient que les descriptions MCP ne dépassent pas les limites : tools ≤2000 chars, prompts ≤3000 chars, resources ≤1000 chars. Garde-fou contre la dilution du contexte LLM. Fait échouer la CI si une description est trop longue.
- **Plafond de pagination sur les recherches** — `MAX_SEARCH_PAGE = 100` (configurable dans `src/constants.ts`). À 500 résultats/page, page 100 = 50 000 enregistrements — au-delà, le modèle doit affiner les filtres au lieu d'itérer indéfiniment. Les schémas Zod rejettent `page > MAX_SEARCH_PAGE` à la validation d'entrée avec un message d'erreur clair. Rationale documentée dans `CLAUDE.md`.
- **Utilisation de `package.json` pour `SERVER_VERSION`** — le transport HTTP lit la version depuis `package.json` plutôt qu'une constante codée en dur. Une seule source de vérité pour la version du serveur.

### Amélioré

- **Documentation développeur** — section "Search Pagination Limits" ajoutée dans `CLAUDE.md` expliquant le pourquoi du plafond (éviter les spirales de pagination avec `openWorldHint: true`) et comment ça marche (validation Zod côté client).
- **Couverture de tests** — 4 nouveaux tests pour les limites de descriptions (tools, prompts, resources) + 1 test pour la validation de `MAX_SEARCH_PAGE`.

### Aucune rupture

- Les outils, prompts et ressources existants sont inchangés — les descriptions qui respectaient déjà les limites passent sans modification.
- Le comportement de recherche reste identique pour les requêtes ≤100 pages — la limite n'affecte que les cas extrêmes (non-filtrés ou trop larges).

## [1.5.3] - 2026-04-26

Patch metadata pour finaliser la publication de 1.5.2 sur le MCP Registry
et GHCR. La 1.5.2 a bien été publiée sur **npm** et **GitHub Releases**
(`.mcpb` attaché), mais les étapes suivantes du workflow ont échoué à
cause d'un format de schéma incompatible dans `server.json` — résolu ici.
Aucun changement de comportement côté serveur.

### Corrigé

- `server.json` : `icons[].sizes` était une chaîne (`"128x128"`), le
  binaire `mcp-publisher` (Go) attend un tableau de chaînes
  (`["128x128"]`). Le JSON Schema MCP Registry tolérait les deux formes,
  pas le publisher. Conséquence en 1.5.2 : la publication MCP Registry
  et la construction de l'image Docker (étapes ultérieures) n'avaient
  pas pu s'exécuter. 1.5.3 republie l'ensemble (npm + GitHub Release
  +.mcpb + MCP Registry + GHCR) avec la correction.

### Note

- Pour les utilisateurs ayant déjà installé 1.5.2 via npm ou via le
  bundle Claude Desktop, **aucune action n'est requise** — le code et
  les outils sont strictement identiques entre 1.5.2 et 1.5.3, seule la
  forme du fichier de métadonnées MCP Registry change.

## [1.5.2] - 2026-04-26

Release principalement orientée **distribution, ergonomie pour le LLM et
qualité d'exploitation**. Aucune rupture sur les outils existants — les
six schémas de recherche corrigés en 1.5.1 sont conservés tels quels. Les
nouveautés ci-dessous s'ajoutent par-dessus.

### Ajouté

- **Prompts MCP pré-orchestrés** (`src/prompts/`) — 6 templates qui
  enchaînent les bons appels d'outils avec les bons filtres officiels
  (`perimeterDynamic`, `perimeterManagers`, `period`, etc.) :
  `synthese_equipe`, `pipeline_commercial`, `factures_a_relancer`,
  `candidats_pour_opportunite`, `fiche_consultant`, `recap_hebdo`.
  Visible comme slash-command dans les clients qui supportent les
  prompts MCP. Le serveur n'exécute rien — il fournit le runbook au
  modèle.
- **Ressources MCP (dictionnaires)** (`src/resources/`) — 19 ressources
  statiques sous `boond://dictionary/*` (états + types pour les six
  domaines de recherche, plus pays / devises / langues) et
  `boond://application/current-user`. Permet au modèle de traduire un
  `state` ou `typeOf` entier en libellé via une lecture de ressource
  plutôt qu'un appel d'outil. Mime-type `application/json`.
- **Image Docker multi-arch sur GHCR** —
  `ghcr.io/fauguste/boondmanager-mcp-server` publiée à chaque tag
  (`linux/amd64` + `linux/arm64`) avec provenance et SBOM. Démarre par
  défaut en transport HTTP sur `0.0.0.0:3000`. Tags `:X.Y.Z`, `:X.Y`,
  `:X`, `:latest`.
- **Listing Smithery** (`smithery.yaml` à la racine) — config
  d'installation un-clic avec UI pour les 7 paramètres d'auth Boond.
  Synchronisé à chaque push sur `main`.
- **`SECURITY.md`** — politique de divulgation responsable, canal
  privilégié = GitHub Security Advisory privé, tableau des versions
  supportées, scope in/out, garanties sur la gestion des credentials
  (env vars uniquement, aucune persistance, aucun log).
- **Catalogue d'outils auto-généré** (`TOOLS.md`) — 156 outils, 6
  prompts, 20 ressources groupés par domaine (alphabétique). Régénéré
  via `npm run docs:tools`. Une étape CI (`npm run docs:tools:check`)
  fait échouer le build si le catalogue dérive du code source.
- **Documentation distribution** (`docs/distribution.md`) — source
  unique de vérité pour ce qui est publié où (npm, MCP Registry,
  GitHub Releases .mcpb, GHCR, LobeHub, Smithery), comment chaque canal
  est synchronisé, et la checklist post-release en 6 points.
- **`CHANGELOG.md`** — nouvelles entrées en français,
  systématiquement extraites par le workflow Release pour le corps de
  la GitHub Release.
- **Métadonnées `server.json`** — `title`, `websiteUrl`, `repository`,
  `icons[]` (logo via `raw.githubusercontent.com`) pour enrichir la
  fiche MCP Registry et les marketplaces qui en découlent (LobeHub).
- **README** — sections "Ressources MCP", "Prompts pré-orchestrés",
  exemple Docker GHCR, mention Smithery / LobeChat.

### Modifié

- **Messages d'erreur API** (`src/services/boond-client.ts`) — sur
  réponse non-2xx, `parseBoondErrorBody()` extrait `errors[].detail`
  (et `title` quand distinct) du JSON:API d'erreur de Boond, et
  `formatApiError()` produit un message focalisé avec un *hint*
  spécifique par statut (401/403/404/422/429/5xx). Le corps brut n'est
  inclus qu'en repli quand le parsing échoue. Avant : ~500 caractères de
  JSON brut illisibles ; après : `BoondManager API 422 …: 422 -
  password mismatch` + diagnostic.
- **Licence** — passage de **MIT à Apache-2.0**. Voir `LICENSE` et le
  nouveau `NOTICE`. Aucune action utilisateur requise pour les binaires
  déjà installés ; les futurs forks doivent intégrer le `NOTICE`.

### Documentation interne

- **`CLAUDE.md`** rafraîchi — section "Search Filter Naming (CRITICAL)"
  qui cristallise la table de correspondance officielle
  (`mainManagers → perimeterManagers`, `states → resourceStates / candidateStates / opportunityStates / projectStates / typesOf` selon
  l'endpoint, vocabulaire `period` par endpoint, préfixes `keywords`
  `CSOC<id>` / `CCON<id>` / etc.) pour qu'aucun futur agent ne
  redécouvre les noms à tâtons. Sections "Adding a Prompt" et "Adding
  a Resource" ajoutées, "CI/CD" mis à jour avec les 4 publications de
  release et le drift check du catalogue.

### CI/CD

- **`docs:tools:check`** branché dans le workflow CI (Node 22) — toute
  PR qui ajoute / renomme / supprime un tool, prompt ou ressource doit
  régénérer `TOOLS.md` (le check fait échouer le build sinon).
- **Workflow Release étendu** — étapes Docker (QEMU + Buildx + login
  GHCR + build-push multi-arch) en plus des publications npm + MCP
  Registry + GitHub Release existantes.

## [1.5.1] - 2026-04-25

Correctif critique des filtres de recherche structurés introduits en 1.5.0 (#29).
Les filtres étaient silencieusement ignorés par l'API BoondManager parce que les
noms de champs en entrée ne correspondaient pas à la spec officielle RAML
(https://doc.boondmanager.com/api-externe/). Les six outils de recherche —
resources, candidates, contacts, companies, opportunities, projects — ont été
vérifiés en direct sur un tenant réel après cette correction : tous les filtres
annoncés s'appliquent désormais.

### Corrigé
- `boond_resources_search`, `boond_candidates_search`, `boond_contacts_search`,
  `boond_companies_search`, `boond_opportunities_search`,
  `boond_projects_search` : les paramètres d'entrée correspondent maintenant
  exactement aux noms attendus par l'API. Avant, le schéma acceptait des noms
  comme `mainManagers`, `states`, `agencies`, `poles`, `businessUnits`,
  `skills`, `typeOf`, `company`, `contact` que l'API n'honorait jamais —
  chaque appel renvoyait le total non filtré.

### Modifié (rupture sur les inputs des 6 outils de recherche)
- Filtres manager / agence / pôle / BU renommés et unifiés sur les six
  endpoints (issus du trait RAML partagé `searchable`) :
  - `mainManagers` → `perimeterManagers` (IDs entiers)
  - `agencies` → `perimeterAgencies` (IDs entiers)
  - `poles` → `perimeterPoles` (IDs entiers)
  - `businessUnits` → `perimeterBusinessUnits` (IDs entiers)
  - nouveau `perimeterDynamic` (`["data"|"managers"|"agencies"|"poles"|"businessUnits"]`)
    pour cibler « mes données / mes N-1 / mes agences » sans avoir à
    récupérer son propre userId au préalable
  - nouveau `narrowPerimeter` (booléen) : passe les jointures `perimeter*`
    en ET au lieu du OU par défaut
- Filtres états / types renommés par endpoint pour coller à l'API (IDs
  entiers issus de `boond_application_dictionary`) :
  - resources : `states` → `resourceStates`, `typeOf` → `resourceTypes`,
    plus `excludeResourceStates` / `excludeResourceTypes`
  - candidates : `states` → `candidateStates`, `typeOf` → `candidateTypes`
  - opportunities : `states` → `opportunityStates`,
    `typeOf` → `opportunityTypes`
  - projects : `states` → `projectStates`, `typeOf` → `projectTypes`
  - contacts : `typeOf` → `typesOf` (avec un `s` final) ; `states` et
    `companyStates` conservés
  - companies : `states` conservé ; le filtre `typeOf` retiré car
    l'endpoint `/companies` ne le supporte pas en search
- Filtres relationnels : `company` / `contact` (singulier) remplacés par
  `companies` (tableau pluriel, projets seulement) ou par la syntaxe de
  préfixe documentée dans `keywords` (`CSOC<id>`, `CCON<id>`, `CAND<id>`,
  `COMP<id>`, `AO<id>`, `PROD<id>`, `CTR<id>`, `MIS<id>`, `PRJ<id>`)
- Vocabulaire de `period` aligné sur l'API par endpoint (ex. `running`,
  `created`, `started`, `closed`, `available`, `working`, `closingDate`,
  `updatedPositioning`, `withActions`, `withoutActions`, `noAction`, …) —
  l'ancienne enum `creation`/`update`/`startDate`/`endDate` était fausse
- Pagination : `MAX_PAGE_SIZE` passé de 100 à 500 (limite officielle de
  l'API) et `DEFAULT_PAGE_SIZE` de 20 à 30 (défaut officiel)

### Ajouté
- `keywordsType` sur resources / candidates / contacts / companies — permet
  de cibler un champ précis pour la recherche texte (`lastName`,
  `firstName`, `fullName` avec `"NOM#PRENOM"`, `emails`, `phones`, `title`,
  `titleSkills`, `reference`, `resume`, `td`, `socialNetworks`, …).
  Auparavant, la recherche se faisait par défaut dans le CV uniquement,
  sans moyen de surcharger.
- Recherche géographique sur resources et candidates : `coordinates`
  (`"lat,lon"`) ou `location` (adresse libre) combinés à `geoDistance`
  (5–200 km)
- Mode ET pour `tools` : préfixer le tableau par `"#AND#"` pour exiger
  tous les outils listés (par défaut : OU)
- Nouveaux filtres branchés sur l'API :
  - resources : `expertiseAreas`, `experiences`, `trainings`,
    `mobilityAreas`, `languages` (`langueId|niveauId`), `flags`,
    `providerCompanies`, `excludeManager`, `shields`
  - candidates : `expertiseAreas`, `experiences`, `trainings`,
    `mobilityAreas`, `languages`, `flags`, `evaluations`, `sources`,
    `availabilityTypes`, `contractTypes`, `providerCompanies`, `shields`,
    `perimeterManagersType` (`"main"|"hr"`)
  - contacts : `expertiseAreas`, `tools`, `influencers`, `flags`,
    `completeness` (ex. `["email:empty","phone:empty"]`), `shields`
  - companies : `expertiseAreas`, `origins`, `influencers`, `flags`,
    `shields`
  - opportunities : `expertiseAreas`, `tools`, `places`, `durations`,
    `origins`, `flags`, `positioningStates`, `shields`,
    `perimeterManagersType`
  - projects : `expertiseAreas`, `flags`
- Descriptions des six outils de recherche réécrites avec des exemples
  d'appel concrets (mes données / mon équipe, par état, par période, par
  entité liée) pour que le modèle choisisse le bon filtre du premier coup

### Notes
- La validation `strict` est conservée sur chaque schéma de recherche : tout
  appelant qui passerait encore l'ancien nom (`mainManagers`, `agencies`,
  etc.) recevra un rejet clair plutôt qu'un résultat silencieusement non
  filtré.
- Les 274 tests unitaires existants passent ; la vérification en direct sur
  un tenant réel confirme que chaque filtre restreint bien les résultats.

## [1.5.0] - 2026-04-24

### Ajouté
- Schémas Zod structurés pour les recherches resources, candidates,
  contacts, companies, opportunities, projects, avec champs typés (#29)
- Sérialisation des paramètres tableau en notation `key[]=v1&key[]=v2`
- `registerSearchTool` accepte désormais des overrides schema / title /
  description

### Note
- Les filtres structurés introduits en 1.5.0 ne s'appliquaient pas
  réellement sur l'API BoondManager (mauvais noms de paramètres).
  Utiliser 1.5.1 — c'est la version qui rend opérationnel le design des
  filtres de 1.5.0.
