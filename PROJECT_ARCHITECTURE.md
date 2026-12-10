# Project Architecture

> **Scope and method.** This document describes the repository as inspected on 2026-09-16. It is based on the checked-in Python, templates, JavaScript, shell scripts, manifests, and configuration—not on a running database or an assumed deployment. Values from `.env`, credential files, and tokens are deliberately not reproduced. Route declarations in `app.py` are the source of truth for route existence; handler code determines behaviour and authorization.

## 1. System Architecture Overview

### What this system is

Shaman is a multi-tenant education/test-series portal. A single Tornado process serves tenant-branded public sites, browser/API clients, Android/iOS-related APIs, per-tenant WL Admin screens, privileged-platform admin screens, and a privileged-domain global-user back office. PostgreSQL is the primary application store, accessed asynchronously through one `asyncpg` connection pool. The tenant model is not a separate deployment per customer: the inbound `Host` selects a client record and most tenant data uses an `eg_<client-id>_*` table family plus shared global tables.

The server is intended to listen only on `127.0.0.1`; the checked-in nginx template terminates TLS and proxies requests to an upstream named `wl_frontends`. `xheaders` is enabled so Tornado derives client address information from proxy headers.

```
browser / mobile WebView / app
        │ HTTPS, Host, proxy headers
        ▼
nginx (TLS, / → wl_frontends; two manifest/service-worker rewrites)
        ▼
Tornado Application in app.py, localhost:<port>
        │
        ├─ BaseHandler.prepare() → tenant + device + session/SSO context
        ├─ matched public/API/WL-admin/admin/app handler
        └─ Tornado template render | JSON response | redirect | StaticFileHandler
        ▼
PostgreSQL, local media/static files, and selected external services
```

### Startup and application state

`app.py` runs `init()` before creating `Application` and starting the Tornado `IOLoop`.

1. `settings.get_config()` loads `.env`, reads the Gram Haat key file, creates the `asyncpg` pool, configures Tornado template/static roots, cookie secret, defaults, language map, and the initially empty tenant map.
2. `settings.generate_external_common_menu_json(pool)` writes `static/json/external_common_menu.json` from global taxonomy.
3. `settings.generatePackageBundleLocationJSON(pool)` generates bundle-location data under static JSON.
4. `settings.initializeWhiteLabelClientConfig(config)` loads all enabled clients and autoloadable metadata into `config['whitelabel_clientlist']`, keyed by domain.
5. `Application` instantiates the complete route list, keeps it in `settings['routes']` for role redirects, and listens on localhost. The default port is `8001`.

`settings.get_config()` sets `debug: True` in the current source. When `DB_HOST` equals the hard-coded staging RDS hostname, it additionally enables autoreload and disables compiled-template/static-hash caches.

### Exact incoming-request lifecycle

1. **Proxy ingress.** Nginx forwards the original `Host` and real/forwarded address headers. The provided config redirects HTTP to HTTPS, collapses double slashes, and proxies every normal path. It rewrites `/whitelabel-manifest.json` to `static/json/whitelabel-manifest.json` and `/serviceworker.js` to `static/js/serviceworker.js`.
2. **Tornado route selection.** Tornado regex-matches the request against `Application.routes` in `app.py`. The route groups are public pages, `/api/...`, `/payment/...`, `/wl_admin...`, `/admin...`, `/global_user...`, SSO, Android, book, YouTube, broadcast, and VLE endpoints. `/static/...` is handled by Tornado's configured static handler rather than appearing in that route list.
3. **Per-request preparation.** Nearly every application handler inherits `BaseHandler`; Tornado awaits its async `prepare()` before the verb method. It sets localhost-only development CORS response headers, validates the host against the in-memory tenant map (with a `www.` fallback), establishes `eg_hosttable_prefix` and `eg_hosttable_meta`, detects device/auth style, loads the tenant's database-backed login session, and may perform SSO auto-login. Unknown hosts receive HTTP 403 before a page/API handler runs. `GlobalUser_BaseHandler` is a distinct preparation path that only accepts the privileged tenant host and uses global sessions.
4. **Feature/route guard.** Decorators such as Tornado `@authenticated`, `@privdomainauthenticated`, `@userAccessByRole`, and the level/team decorators execute around the handler method. Some public-page gating is also enforced in `prepare()` (`ft_disable_testseries` redirects selected public handler classes to `/my_profile`).
5. **Handler work.** Handlers acquire connections from `settings['pool']`, use tenant-qualified tables where appropriate, call shared functions in `settings.py`, and may call external APIs (payments, Dropbox, SSO/OIDC, Zoom, Firebase, mail/SMS, Google services). The public API response convention is `BaseHandler.write_api_response()`—`status`, `code`, `msg`, and a `result` containing optional user/data.
6. **Response delivery.** Page handlers call `self.render(template, r_data=self.eg_hosttable_meta, ...)`; Tornado compiles/executes its template language and writes HTML. API handlers write JSON-compatible objects. Payment/auth/page flows may redirect. Static paths are read by `EgStaticFileHandler`. Unhandled URLs go to `common.Default404Handler`, which renders desktop/mobile 404 HTML.
7. **Error delivery.** Both base handler types override `write_error`, call `settings.requestHandlerErrorLogging()` when exception info exists, then finish a minimal HTML error document. This means errors are not rendered through the normal themed template.

### Handler and route responsibilities

| Route family | Main module | Responsibility |
|---|---|---|
| `/`, public catalog/account/content/payment-result pages | `handlers/common.py` | Server-rendered public portal, device/template selection, page-specific database context. |
| `/api/v1`, `/api/v2`, `/payment` | `handlers/api.py` | Catalog, tests/quizzes, profiles, authentication, checkout/gateway callbacks, offers, feedback, current affairs/news, generic/app operations, external integrations. |
| `/wl_admin`, matching AJAX APIs | `handlers/wl_admin.py` | Per-tenant administration: content/taxonomy, packages, coupons, customer/site customization, analytics, classroom/live classes, courses/e-library/ERP. |
| `/admin` | `handlers/admin.py` | Privileged-domain platform/global-content administration and taxonomy/database tooling. |
| `/global_user` and its APIs | `handlers/global_user_common.py`, `handlers/global_user_api.py`, `handlers/global_user_base.py` | Privileged-domain sales/CSM/support and client/revenue/analytics back office. |
| `/api/v1/android/...` | `handlers/android_handlers.py` | App version/features, app offers, mobile test/catalog operations and generic Android actions. |
| `/sso_client/...` | `handlers/openid_client.py`, `handlers/sso_utils.py` | OIDC-like sign-in callback, package activation, cross-domain-cookie SSO. |
| `/api/v1/book/...` | `handlers/books.py` | Book data/operations and chapter quality control. |
| `/api/youtube_project/general` | `handlers/youtube_project_api.py` | Quiz/image-oriented YouTube project API. |
| `/wl_admin/memrefresh/wlclient` | `handlers/broadcast.py` | Internal receiver that refreshes a tenant's in-memory configuration. |

`upstream_broadcaster.py` is a separate localhost Tornado service. It broadcasts a tenant refresh to application instances, starts import workers, and owns a database-polled cron-service loop for Firebase notifications. It is not mounted inside `app.py`.

## 2. Multi-Stack & Responsive Routing Strategy

### Stacks that coexist

This is a hybrid system, not a uniform SPA or a micro-frontend platform:

| Stack | Location | Where it renders |
|---|---|---|
| Tornado templates + AngularJS 1.6 + jQuery/Bootstrap 3 | `template/`, `template/mobile/`, `static/js/`, `static/css/` | The default desktop and mobile public UI, pages, WL Admin, admin and global-user screens. Templates inherit `base.template` or `mobile/base.template`. |
| CRA React 17 | `react_frontend/` | A standalone Gibbon marketing/landing-site bundle deployed to `/static/react_build`. It has its own `BrowserRouter` and client-side breakpoint (`<= 992px`) choice between mobile and desktop components. No Tornado public route renders this bundle in the inspected code; its public use is via its static URL/deployment. |
| CRA React 18 | `react_frontend_shaman/` | The iOS mWeb/PWA/L2 interface deployed to `/static/react_frontend_shaman`; Tornado explicitly renders its `index.html` for selected mobile routes. |
| GrapeJS/dynamic homepage HTML | `template/homepage_template_2*.html`, `static/eg_dynamics_page/` | Inserted inside a same-origin iframe through `srcdoc`, driven by stored JSON/HTML and postMessage—not a separately deployed frontend. |

The repository contains special template families `cdi_iprep` and `cdi_zaossa`, selected by hard-coded tenant IDs `369` and `1006`, respectively. They are legacy theme forks, not a general routing framework.

### Desktop/mobile selection

On every `BaseHandler` request, `isMobile()` uses the `pextn` cookie first (`1` iOS, `2` iOS web mobile, `3` Android); otherwise it inspects User-Agent and treats iPad as desktop. This server-side result selects mobile versus desktop Tornado templates in `common.py`.

Examples of the route decision are:

| Path/feature | Desktop | Mobile |
|---|---|---|
| `/` | `homepage_new.html` unless the active homepage template is 2–6 | `mobile/homepage_new.html` unless template is 2–6; special CDI themes override both. |
| catalog L0 | legacy `ecatalog_L0Single.html` | React 18 `static/react_frontend_shaman/index.html`. |
| catalog L1 | legacy `ecatalog_L1Single.html` | legacy mobile template; React is explicitly not used. |
| catalog L2 | legacy `ecatalog_L2Single.html` | React 18 by default; `?old_mweb_page` forces legacy mobile. |
| `/my_profile` | legacy `user_profile.html` | React 18 by default; `?old_mweb_page` forces legacy mobile. |
| daily news/current affairs | legacy desktop template | React 18 entry document. |
| tests, reports, account, login, signup, package pages | legacy desktop templates | corresponding mobile templates, with iOS/Android WebView flags controlling header/footer. |

The React 18 app is particularly app-oriented. Its `App.js` routes all unmatched paths to `L2Page`; it uses browser router paths rooted at its configured static `homepage`, calls relative Tornado APIs with credentials, owns language/PWA hooks, and uses `BroadcastChannel` plus same-origin iframes for login/session recovery. It also has app/WebView bridge code for Swift and device-state calls. Therefore a Tornado route that returns the React index document is still responsible for tenant validation and cookies; subsequent XHRs re-enter Tornado normally.

### How the stacks share one page

There is no evidence of module federation, server-side React rendering, or an independent micro-frontend orchestration layer.

* **Normal legacy pages:** Tornado performs server-side template inheritance/stitching. The base template injects common header/footer and AngularJS/jQuery, then a child template injects route-specific body/scripts.
* **React mWeb:** Tornado returns the static React `index.html` as the document response for selected mobile routes. CRA controls the DOM below `#root`; it calls Tornado JSON APIs. This is multi-bundle/page-level selection, not component-level co-rendering.
* **Dynamic homepages/pages:** Tornado renders a legacy shell containing an iframe. The iframe gets a complete dynamic document through `iframe.srcdoc`; parent and iframe exchange JSON, scroll, height, and redirect messages using `postMessage`. For `/`, JSON comes from `/api/v1/generic_handler?action=get_v2_homepage_customized_json`. For static extra pages, it loads client-owned `<path>.json`, falling back to `<path>.html`, from the tenant custom-page media directory. This is iframe isolation.
* **In-app legacy screens:** React's `L2Page` opens legacy login, cart, test, and report URLs in same-origin iframes/modals and communicates through `postMessage`/`BroadcastChannel` to survive automatic logout. This is another iframe boundary, not direct component reuse.

### Build/deploy behavior

Both frontend projects are Create React App projects. `npm run build` runs `react-scripts build`, then the configured `postbuild` script. The React 17 postbuild removes `static/react_build` and copies `react_frontend/build` there. The React 18 postbuild removes `static/react_frontend_shaman` and copies its build there. Both `.env` files disable source maps. `react_frontend_shaman` is a tracked source directory **and** the current workspace has an untracked built deployment directory under `static/`; this report does not treat the latter as source of truth.

## 3. White-Label Engine & API-Driven Behavior

### Tenant resolution and data model

The tenant engine is host-based and starts before handler-specific logic. At boot, `initializeWhiteLabelClientConfig()` queries:

* `eg_whitelabel_clients` for core identity/domain/FQDN/cookie-domain and main feature columns;
* `eg_whitelabel_client_meta` for rows with `auto_load IS TRUE`;
* `eg_whitelabel_client_features` for the small cache-critical feature set.

It creates `settings['whitelabel_clientlist'][domain]`. `BaseHandler.prepare()` reads exact `Host`, then retries with `www.` removed. Its value provides `eg_hosttable_prefix` (tenant ID) and `eg_hosttable_meta`; the latter is passed to templates as `r_data`. The code adds `whitelabel_priviledge_client: True` only for the configured privileged tenant ID.

The resulting request context controls both which local-table namespace a handler queries (`eg_<id>_...`) and how content is branded (logo, favicon, name, contacts, legal/SEO/pixel/tracking IDs, social login configuration, homepage structures, FQDN, cookie domain). The cached JSON metadata keys `homepage_slider`, `homepage_banner`, and `homepage_masthead` are decoded before insertion; other auto-loaded values remain strings.

### Cache and invalidation

This is an application-memory cache, one per Tornado process, not Redis or a general distributed cache.

* Full cache population happens at application startup.
* A targeted refresh re-queries one client after client-meta change/new client/domain migration/disable. `delete_old_domain` removes the old map key; `ft_disable_portal` removes the current domain key, causing later requests to fail host authentication.
* `settings.broadcastUpdate()` sends an HTTP request to the separate broadcaster. `upstream_broadcaster.py` fan-outs to each configured localhost app port. The app receiver `WLClientRefresh` validates a fixed request key and invokes the targeted cache refresh.
* `autoUpdatePortalCachedData.py` and several generated JSON assets are separate persistence/cache-maintenance mechanisms. They are not substitutes for the live `whitelabel_clientlist` refresh.

### Cached versus request-time behavior

| Behavior/configuration | Resolution point | Effect |
|---|---|---|
| Core branded metadata and selected flags | In-memory `eg_hosttable_meta` | Template `r_data`, cookie domain, client identity, portal availability, basic navigation/branding. |
| Homepage template choice | DB each `/` request: `ft_allow_homepage_customization` | Chooses default homepage vs iframe-driven templates 2–6. |
| Extra page, custom JSON/HTML | Browser requests tenant media path | Iframe loads stored page data based on request pathname. |
| Test eligibility | DB/shared helpers at protected test/page/API use | Checks free/package entitlement, client test limit, classroom assistance, reattempt/restriction policies. |
| Payment/currency gateway behavior | DB at payment time | Enables/disables gateways, tenant credentials, PayU exclusivity, international currency/revenue-sharing rules. |
| Feature flags beyond the cache-critical subset | DB in individual handlers/APIs | Controls, among others, quizzes, review tests, app features, live classes, e-book download, PWA/app customization, signup customization, SMS, certificates and dynamic tests. |

The cache-critical feature subset includes coupon menu, customizable extra pages, test-report PDF, dynamic test creation, test-series disablement, exam calendar, and portal disablement. Main client columns additionally cache CLAP/classroom assistance, offers, offline payment, L2 single page, package-test limit, PayU exclusivity, powered-by display, and cookie-domain information.

### Themes, assets, and feature application

`template/base.template` and `template/mobile/base.template` inject per-tenant favicon, logo, name, social-login client ID, canonical/SEO metadata, Google Tag Manager/Analytics, Facebook pixel, PWA manifest selection, footer/header visibility, and privileged-tenant variants. Page handlers pass extra per-route data such as catalog breadcrumbs and client media locations.

The admin customization handlers manage homepage/site info, app customization, login/signup configuration, offers, current affairs/news, exam imagery/order, L2 pages, extra pages, social/SSO and feature toggles. Features are not only cosmetic: they can remove the portal from the host map, suppress test-series public routes, change role-enabled admin views, enable payments/currencies, change content visibility, and influence API payloads.

## 4. Authorization, Authentication & Security Checks

### Request-level security model

1. **Host authorization:** `BaseHandler.prepare()` is the universal tenant boundary. A request must have a host in the cache (optionally after stripping `www.`) or receives 403. `GlobalUser_BaseHandler.prepare()` further limits the global-user portal to the privileged tenant host.
2. **Device-aware session transport:** `X-Device-Accept: android` uses named request/response headers; all other clients use Tornado signed cookies. Login mode is `eg_user`/`X-Device-Logged-In-Auth`; temporary signup mode is `eg_temp_user`/`X-Device-Signup-Auth`; test/quiz submission modes use dedicated temporary auth keys. Cookie expiry is 3 days for logged-in browser sessions, about 10 minutes for signup, one day for test evaluation, and 6 hours for quiz evaluation; iOS/Android login cookie lifetime is multiplied by 20.
3. **Server-side session validation:** The signed client value is only `user_id;token`; `prepare()` queries `eg_<tenant>_login_session` and accepts it only when token matches. Invalid state is actively cleared. Login creates/replaces the database token, and logout deletes it. Global users use a separate `eg_global_login_session` table and `eg_global_user` signed cookie.
4. **SSO fallback:** If the tenant's `ft_allow_sso` is enabled and normal auth did not establish a user, `SSOUsingCrossDomainCookie()` reads configured OAuth-client cookie/end-point/API-key data, validates the external response, and invokes the internal auto-login/signup flow. It avoids this fallback for Android's cookie-decode action.
5. **Input/output safeguards present in code:** `sanitize_input()` delegates sanitization to Bleach in an executor; database calls generally use `asyncpg` positional parameters. Password hash helper is SHA-256 truncated to 32 characters. `requestHandlerErrorLogging` records exceptions.

### Route guards and roles

* Tornado `@authenticated` guards student/profile/test/report/API pages. It uses `get_current_user` semantics backed by values established in `prepare()`.
* `@privdomainauthenticated` requires the current tenant ID to equal `WHITELABEL_PRIVILEDGE_CLIENT_ID`; it protects privileged public campaigns and numerous platform-admin operations.
* `@adminauthenticated` requires access level `0`.
* `@userLevel5/6/7/8` require an authenticated user whose numeric access level is at or below the indicated ceiling; level 7/6 include extra privileged-client exceptions/denials for selected handlers.
* `@userAccessByRole` is the primary WL Admin gate. `handlers/base.py`'s `USER_ROLES` maps access levels `0–8, 10–12` to exact module/class/method allow-lists. It redirects a user without access to the first allowed route (or 403 for level 9). `wl_admin.py` uses it on essentially every administrative page and AJAX action.
* `@userAccessRoleManager` performs the equivalent allow-list check for global users. Its map distinguishes global admin (0), support (3), CSM (4), content manager (5), sales manager (6), sales user (7), analytics viewer (8), and disabled (9) capabilities.
* `@techTeam`, `@techManager`, `@salesTeam`, `@customerSupport`, and `@contentTeam` are explicit user-ID allow-lists, with staging additions, used for narrowly scoped privileged admin actions.

Tenant roles are thus not a pure RBAC policy stored centrally: tenant-local sessions carry numeric levels, handlers/decorators contain allow-lists, and several restrictions are tenant-feature or tenant-ID sensitive. For example, the privileged client can access certain level-7/level-6 exceptions; `ft_disable_testseries` diverts particular public handler classes; client package limits/CLAP alter test entitlement; and the global-user portal is unavailable to all non-privileged hosts.

### Security observations from current code

* The current Tornado config has `debug: True`; staging additionally enables autoreload. Production deployment should verify these are overridden/appropriate.
* No `xsrf_cookies` setting is present in `get_config()`. Cookie-authenticated POST routes therefore rely on handler-level validation/auth rather than Tornado XSRF tokens.
* CORS is hard-coded to `http://localhost:3000` with credentials in both base request and static handlers. That is tailored for local React development rather than a general tenant-origin CORS policy.
* Broadcast refresh uses a fixed key embedded in source and HTTP to localhost. It is reachable only through the internal listener in the intended topology, but key handling is a maintenance/security concern.
* The repository currently includes credential-shaped files and a `.env`; their contents should remain secret and should not be committed/copied into client bundles.

## 5. File Serving & Static Asset Delivery

### Tornado static files

`settings.get_config()` sets `static_path` to `static/` and registers `EgStaticFileHandler`. Tornado's conventional `/static/<path>` mapping therefore reads this tree. The handler adds development CORS headers and overrides `validate_absolute_path()` only to redirect:

* `/static/react_frontend_shaman/index.html/l2_page` → `/static/react_frontend_shaman/index.html`;
* `/robots.txt` → `/robots`.

Tornado `static_url()` is used throughout templates, so hashes/cache-busting follow Tornado's static settings (except where staging disables static hash cache). Static content includes legacy JS/CSS/images, dependencies under `static/node_modules`, GrapeJS dynamic-page assets, service workers, generated JSON, PWA assets, and the copied CRA bundles.

### Local tenant media

`getWhitelabelClientMediaLocation(category, tenant_id)` maps a fixed media-category key to a folder under `WHITELABEL_CLIENT_MEDIA_PATH/<tenant-id+251994>/<category-folder>`. The offset obfuscates the raw tenant ID in URLs; it is not an authorization check. Categories cover current affairs/news, offers, reports/PDFs, notifications, QC screenshots, exam/menu and custom-page assets, login/signup, L2 images, homepage templates 2–6, certificate/asset-link files, book-query, courses/e-books/live-class media, and private-key-related uploads.

`saveImageFileUsingFileHandle()` ensures the directory, replaces the source filename with a UUID name, writes bytes, and returns a slash-prefixed path; deletion reconstructs the expected path. Older `saveFileUsingFileHandle()` writes to `WHITELABEL_IMAGE_PATH`. Startup creates configured media directories and several static output folders if absent. User/media path environment variables define their physical placement; they are not inferred from this repository.

### Dynamic documents and generated files

* Tornado templates render server HTML with `r_data` and page `data` into the response.
* `static/json/external_common_menu.json` and package-bundle data are startup-generated from PostgreSQL.
* Homepage dynamic JSON is served by `GenericHandler`; custom page JSON/HTML is fetched directly from the tenant media location by the iframe shell.
* L2 description JSON path is calculated from `L2_SINGLE_PAGE_DESCRIPTION_PATH` with a tenant and privileged-client fallback path; content is selected by page JS/templates.
* Tenant PWA manifest is written/read in the hashed tenant media location. Nginx supplies a friendly manifest endpoint; the mobile base template also points directly at its tenant manifest file.
* `RobotsTxtFileHandler` and iOS/Android asset-link handlers are explicit dynamic endpoints for crawler/app-association files.

### External delivery/proxy integration points

* **nginx** is the checked-in reverse-proxy/TLS integration; no CDN configuration was found in repository configuration.
* **CDNs** are used directly in templates for Google fonts, Bootstrap, AngularJS, Font Awesome, jQuery, MathJax, KaTeX, marked, CryptoJS and similar browser dependencies; these are third-party asset loads, not a configured origin CDN.
* **Dropbox** is an external file store for live-class/video/e-book flows. Temporary upload credentials are exposed for temporary folders only; server code moves content to a live Dropbox folder with a server-held token and generates temporary playback links. It is not proxied as generic `/static` content.
* **Firebase/FCM, Google APIs/Play, Zoom, payment gateways, SSO/OIDC, mail/SMS and Freshdesk/LeadSquared** are handler/service integrations, not file servers.

## 6. Repository Map & Script Directory

### Key directory map

```
app.py                         main Tornado application, all public/API/admin route regexes
settings.py                    runtime config, async DB helpers, tenant cache/media/feature utilities
upstream_broadcaster.py        separate localhost fan-out/import/cron-worker Tornado service
handlers/
  base.py                      tenant request context, sessions, auth modes, WL role decorators
  common.py                    public page handlers and desktop/mobile/React template switching
  api.py                       public/browser API, checkout, auth, app/general APIs
  wl_admin.py                  tenant admin UI and AJAX implementations
  admin.py                     privileged platform administration
  global_user_*.py             privileged-domain global-user portal and APIs
  android_handlers.py          Android APIs; openid_client.py/sso_utils.py SSO; books.py book APIs
  services/                    notifications, imports, FCM, question data and YouTube support
template/                      Tornado templates, including desktop, mobile, admin, WL/global-user families
static/                        Tornado-served legacy assets, dependencies, generated JSON and copied React builds
react_frontend/                CRA React 17 Gibbon marketing bundle
react_frontend_shaman/         CRA React 18 iOS mWeb/PWA/L2 bundle
util/
  createTables.py              initial PostgreSQL schema/tenant setup script
  auto_update/                 scheduled maintenance and cron wrappers
  single_run_script_changes/   historical one-off schema/data migrations (not a migration framework)
  generate/, general/          operator reports, data generators, repairs and provisioning utilities
  test_qdata_fixes/            question-data compatibility/repair transformations
docs/                          operational and feature documentation
util/wl_client_nginx_template.config  nginx tenant vhost template
requirements.txt               pinned Python runtime dependencies
```

### Application/build commands

| Command/script | What it does | When to execute |
|---|---|---|
| `python app.py [-p PORT]` | Runs startup generation/cache initialization, then the primary localhost Tornado server (default `8001`). | Local/integration app startup after valid environment/database/media setup. |
| `python upstream_broadcaster.py` | Starts the separate configured-port broadcast/worker service and its minute scheduler. | Only where the internal broadcast/import/Firebase cron service is intended to run. |
| `npm start` in either React folder | CRA development server. | Frontend development; the server CORS allowance targets this local workflow. |
| `npm run build` in `react_frontend/` | Builds React 17, then deletes/copies build output to `static/react_build`. | Before serving/deploying changed Gibbon bundle assets. |
| `npm run build` in `react_frontend_shaman/` | Builds React 18, then deletes/copies build output to `static/react_frontend_shaman`. | Before serving/deploying changed iOS mWeb/L2 bundle assets. |
| `npm test` / `npm run eject` | CRA test runner / irreversible CRA configuration ejection. | Tests as needed / only with an explicit ownership decision. |
| `util/general/create_react_build.py` | A workstation-specific helper that hard-resets/cleans/checks out/pulls the `whitelabel` branch and runs the React 18 build. | **Do not run casually**: it uses destructive git operations and an embedded macOS path. |
| `util/generate/generateJsonAndCsv.py` | Converts imported raw static-content CSV files into JSON and reorganizes language content, per root README. | After placing the source CSVs in `static/json/raw_static_content_json/csv_files/`. |

### Scheduled scripts: exact current schedule

The shell wrappers identify the scripts that are operationally scheduled; run the wrapper only from the configured deployment path/Python runtime, not from an arbitrary workstation.

| Cadence wrapper | Exact invoked jobs |
|---|---|
| `cron_1_min.sh` | free Zoom accounts, renew near-expiry Zoom meeting IDs, notify students for classes scheduled after 10 minutes. |
| `cron_5_min.sh` | Changes directory only; currently invokes no job. |
| `cron_10_min.sh` | check/send mail when in-house server is off. |
| `cron_30_min.sh` | refresh Zoom S2S OAuth token; authorize pending temporary Razorpay transactions on capture. |
| `cron_60_min.sh` | refresh Dropbox access token; expire packages; update question signatures/daily current affairs/Zoom cloud usage/cap limits/L2 JSON/section data; alert delayed Zoom pull/disk threshold; prune unwanted L0/L3 levels. |
| `cron_1_day.sh` | renew SSL; repair question fonts; duplicate current-affairs taxonomy; refresh portal cache, package maps, ratings, sitemap/current news, offer images/user cache/quiz tests/QC/book/package/course counts/currency/live-class notifications/exam-catalog JSON; update invoice/repro orders; collect Google Play installs/rating/crash metrics. It also invokes `userSignupIntentUpdateSchema.py`, so that historical “single-run” file is currently scheduled. |
| `cron_30_day.sh` | update current-affair questions in L5 tests. |

### Utility-script inventory and execution policy

There are **694** Python/shell files under `util/`: 56 in `auto_update`, 4 Google Play helpers, 59 `general`, 36 `generate`, 520 `single_run_script_changes`, 12 question-data fixes, plus setup/import/notification/forum utilities. The repository has **no migration runner, ordering manifest, checksum table, Makefile, or package-level task registry**. In consequence, a file under `single_run_script_changes/` is an individually named historical change—not a command that should be replayed as a batch.

The inventory below lists every utility family and its precise execution contract. For the 520 one-off files, the filename is the migration's stable, exact declaration of the affected operation; they are intentionally grouped because execution is per named file after inspecting its SQL/arguments against the target database. This avoids the dangerous and incorrect implication that all historical migrations may be executed in lexical order.

| Directory / exact scripts | What they do | When to execute |
|---|---|---|
| `util/createTables.py` | Defines the initial database schema and per-client table creation/setup logic, with extensive table/field documentation. | Bootstrap a new compatible database/client only; not normal deployment. |
| `util/auto_update/*.py` | Recurring maintenance jobs named by outcome: package expiry/ownership/counts, test/section/signature/QC data, current affairs/news/quiz/catalog/sitemap/cache/rating data, Zoom lifecycle/storage/tokens, Dropbox tokens, payment authorization/invoicing, notifications and capacity/disk/server alerts. | Only through the cadence wrappers above or an intentionally scheduled operations run. |
| `util/auto_update/google_play/{googlePlayUtil,autoUpdateAppInstallsInsight,autoUpdateAppRatingInsight,autoUpdateAppCrashInsight}.py` | Google Play API helper and three app-metric collectors. | Daily scheduled job after Google service-account configuration. |
| `util/test_qdata_fixes/*.py` | Targeted transformations for answer data, Arial/font/unicode/prewrap formatting, missing language keys, moved questions, per-question marking/manual changes, sectional time, sorting-group signature and TCY cleanup. | Only after selecting the appropriate remediation for identified qdata; font repair is daily scheduled. |
| `util/firebase_notification/send_test_update_notification.py` | Sends an individual test-update Firebase notification job. | Invoked by the broadcaster's database-driven cron service after a matching cron row is due. |
| `util/forum_specific_dumps/{L0_L1_dropdown_data,forum_import_dump_taxonomy_and_data_}.py` | Produce/import forum-oriented taxonomy/dropdown data dumps. | One-off forum data import/export work. |
| `util/general/content_scrapping/examset/{scrape_data_for_examset_site,insert_scrap_data_into_db}.py` | Scrape the external ExamSet source and import its scraped output. | Controlled content-ingestion workflow, not web serving. |
| `util/general/create_new_L0.py`, `copy_complete_l2.py`, `L0_L1_remapper.py`, `renameL2usingCSV.py`, `nonprestigious_2_prestigious.py`, `deleteLevels*.py`, `detachL1WithZeroL5.py`, `deleteRepeatedL5.py`, `move_eg_tests_to_lang_acrchitecture.py`, `convertNormalTestsIntoSectionalTime.py`, `updateL5Marking.py`, `updateL5TestMarking.py`, `supSub_UPSC_Corrector.py` | Taxonomy/test hierarchy creation, copying, remapping, deletion and question/test-format data repairs. | Explicitly scoped data-maintenance run, after backup and review. |
| `util/general/{activate_l2_package_with_activation_key,activateAllTestsForAdditionalUsers,allowInternationalCurrencyForClient,enable_custom_razorpay,enable_custom_paypal_payment_gateway,enablePhonePePaymentGateway,enable_optional_que_feature_in_section_of_l5s,onBoardGibbonForSchool,update_new_ui_json_for_clients,insert_default_homepage_template_json_in_general_configurations}.py` | Enable/allot tenant product, payment, UI or exam features and seed default configuration. | Controlled tenant onboarding/configuration action. |
| `util/general/*Dropbox*`, `downloadAndDeleteZoomRecordings.py`, `download_cloud_recording_and_free_cloud_space.py`, `multimedia_download.py`, `upload_videos_to_dropbox_using_video_course_xpath.py`, `scriptToConvertLiveClassVideosIntoMultiQuality.py`, `convertVideoCourseVideoIntoMultiQuality.py`, `fix_bitrate_of_dropbox_videos.py` | Move/download/convert/clean course and live-class media. | Media operations with Dropbox/Zoom credentials; review destructive implications first. |
| `util/general/{checkWorkingLinks,filter_nginx_log_in_timerange,get_unique_questions_in_l3,showL5HierarchyById,localTestingConverter,proxy-shaman-transporter,sql_pgsql_transfer,sync_orig_db_wl_db,mergeWL_nonWL,schema_updates,primary_sequence_index_fix}.py` | Diagnostics, transfer/proxy/local conversion, schema/sequence and sync operations. | Engineering/operator maintenance, with target/environment arguments reviewed. |
| remaining `util/general/*.py` | One-off reports/cleanup/repair for transactions, coupons, reports, PWA/iOS, books, exams and internal settings; each file's verb/object names its concrete target. | Never blanket-run; inspect the named script and back up the target data. |
| `util/generate/*.py` | Generates coupons/groups/users/packages, CSV/JSON reports/exports, question/client/revenue/lead/Zoom reports, missing-level data, translations, PWA manifests and SSL client configuration/removal artifacts. | On-demand operator/reporting/provisioning work. `configure_ssl.sh`/`remove_ssl.sh` run Certbot/nginx and are destructive infrastructure operations. |
| `util/generateSSLForDomain.py`, `util/generate/{bulk_configure_ssl.py,configure_ssl.sh,remove_ssl.py,remove_ssl.sh}` | Generate/manage tenant TLS/nginx configuration and certificates. | Only for approved domain provisioning/removal on the target server. |
| `util/single_run_script_changes/*.py` (520 named files) | Historical forward/backfill/repair scripts. Names beginning `add`/`create`/`insert` add a schema object, column, feature/config key, cron registration, credential/config datum or backfill; `update`/`move`/`transfer`/`rename`/`restructure` alter data/schema; `delete`/`drop`/`remove`/`truncate`/`rollback` are data/schema-destructive repairs; `enable`/`disable` toggle a named product capability; `fix`/`rectify`/`recover` repair named data defects; `get`/`generate`/`list`/`find` report or audit. | Each is to be run once only when its named schema/data transition is required and the source confirms parameters/side effects. They are not an ordered migration framework and several are irreversible. |
| `util/generate/genrateTornadoErrorLogInsight.py` and `util/generate/genPurgePath.py` | Analyze Tornado error logs / generate a purge path. | Operational diagnostics/cleanup planning. |

#### One-off migration name index (all `single_run_script_changes` files)

The directory's 520 individual scripts fall into these exact filename-led operations. This list is intentionally maintained as an execution index rather than a recipe to execute them together:

* `add_*`, `addColumn*`, `addColumns*`, `addTable*`, `addTables*`, `addDate*`, `addNew*`, `adding*`, `create*`, `dbConfig*`, `defaultEnable*`, `dropbox_base_path_insert_script.py`, `insert*`, `initialize*`, `majorXDADevicePerformanceSchemaUpdate.py`, `make_autoload_true_for_new_clients.py`, `modify*`, `move*`, `moving*`, `register*`, `revenueSettlementSchemaChanges.py`, `schema*`, `SettingValidity*`, `userSignupIntentUpdateSchema.py`: named schema/config/data introduction or backfill.
* `delete*`, `drop*`, `remove*`, `removing*`, `rollback*`, `truncate*`: named cleanup, deletion, rollback or schema removal; treat as destructive.
* `update*`, `Update*`, `updating*`, `replace*`, `rename*`, `restructure*`, `restoring*`, `rectify*`, `fix*`, `sync*`, `transfer*`, `reinsert*`, `revert*`: named correction, conversion, migration or data synchronization.
* `enable*`, `hidePackagesForClients.py`, `reinsert_paid_key_on_live_class_not_expired.py`: tenant/product visibility or capability change.
* `get*`, `generate*`, `list*`, `find*`, `examRatingAndSeledtedStudents.py`, `discrepancy_across_languages.py`: audit/report/analysis utilities.

Before running any named one-off, open that file: many encode client IDs, SQL, filesystem paths, payment/media credentials, or environment-specific assumptions. The script file itself is the authoritative explanation of its exact target; its presence is evidence that the migration has existed, not that it remains necessary.

### Configuration inputs

`requirements.txt` pins the Python runtime libraries (Tornado 5.1, asyncpg, aiohttp, Authlib, Firebase/Google, Dropbox/AWS-adjacent dependencies, document/image/PDF utilities, etc.). `.env` provides runtime configuration such as database connectivity, cookie secret, tenant/media paths, privileged-client ID, service URLs/keys, and external credentials. The repo also contains service-account/credential-shaped artifacts; use a secure secret-management/deployment process rather than treating them as application source.

## Architecture Summary

The core architectural contract is: **nginx preserves host → Tornado `BaseHandler.prepare()` resolves the tenant and session → a route handler applies role/feature checks → server template, JSON, redirect, static file, or iframe/React entry is returned.** White-label behavior is primarily host-to-tenant resolution plus database metadata/features, with a small in-memory cache refreshed through the internal broadcaster. Desktop and mobile are mostly server-selected legacy templates; React is selectively returned as a whole page bundle for iOS mWeb/PWA flows; dynamic homepages are same-origin iframe documents fed by tenant JSON/HTML.

## Detailed multi-tenant evidence and operational caveats

This section records the concrete implementation evidence most relevant to operating the platform safely. It deliberately distinguishes implemented controls from controls that would be desirable but were not found in this repository.

### Tenant context and database-scoping patterns

`BaseHandler.prepare()` is the outer tenant trust boundary. It reads the incoming `Host`, resolves it through the in-memory `settings['whitelabel_clientlist']` map (retrying without `www.`), and stores the server-resolved client ID in `self.eg_hosttable_prefix`. An unknown host receives HTTP 403 before the requested handler executes. `settings.initializeWhiteLabelClientConfig()` builds that map by joining active/auto-loaded white-label client rows to their metadata; its targeted refresh path removes disabled/stale entries and republishes the replacement configuration.

The normal query convention is to interpolate this trusted, host-derived ID into a per-client table name and bind all values separately:

```sql
SELECT token, user_name, access_level, user_id
FROM eg_<client_id>_login_session
WHERE user_id = $1
```

Other per-tenant families include `eg_<client_id>_user_report`, `eg_<client_id>_test_subscription`, and `eg_<client_id>_section_subscription`. Shared tables use an explicit ownership predicate such as `origin_wl_id = self.eg_hosttable_prefix` or `client_id = self.eg_hosttable_prefix`. Table identifiers cannot be PostgreSQL bind parameters, so this interpolation is safe only while its value remains exclusively host/cache-derived; request-supplied client IDs must never be inserted into `eg_%s_*` identifiers.

There is no evidence of database row-level-security policies, a tenant-aware ORM, or a universal query interceptor. Consequently, tenant separation is enforced by the host-derived table family and each developer including the tenant predicate for shared tables. This is the principal review rule for every new query.

| Access type | Intended boundary | Code-level consequence |
| --- | --- | --- |
| Student/client-admin request | Host resolves to one `eg_hosttable_prefix`. | Query only that tenant table family or apply its shared-table predicate. |
| White-label administration | `@userAccessByRole` plus tenant context. | Administrator permissions govern available handlers/actions, while the handler must still query its tenant scope. |
| Global operations | Privileged domain and global-session path. | Cross-client IDs/tables are allowed only in explicitly privileged handlers such as support/Freshdesk operations. |

### Authentication, authorization, and object-level ownership

Following tenant resolution, `auth_data_get()` validates a `user_id;token` pair. Browser sessions use a signed `eg_user` cookie; header-device mode uses `X-Device-Logged-In-Auth`. The token is checked in the resolved tenant's `eg_<client_id>_login_session` table, then `current_user`, `current_user_name`, and `access_level` are set. Login and logout create/delete tokens in that same tenant table. The temporary-signup, test, and quiz cookie/header modes are separate from the normal login session.

The meaningful guards are `@authenticated`, `@adminauthenticated` (level 0), `@userAccessByRole` (method/class/action allow-list in `USER_ROLES`, with level 9 denied), numeric `@userLevel5` through `@userLevel8` gates, the older `@wlAdminAccess`, and `@privdomainauthenticated`. `GlobalUserBaseHandler` is not merely a higher role in the tenant UI: it resolves the configured privileged client/domain and validates `eg_global_login_session`. That separation should be preserved so a client administrator cannot turn a local identity into cross-client authority.

Role decorators authorize routes; they do not automatically restrict a row to its student owner. Two inspected APIs demonstrate the distinction:

- `handlers/api.py:TestReportDataForPdf` is `@authenticated` and queries the current tenant's report table, so the report ID cannot cross into a different tenant. Its query is `WHERE UR.ID=$1`, however, without `UR.user_id = self.current_user`. The later filename uses the current user but the data selection does not.
- `handlers/api.py:SubmitReviewData` updates `eg_<client_id>_user_report` by report `ID` without a `user_id` predicate.

These are intra-tenant object-authorization risks, not a finding of cross-client access. A safer student-owned pattern is `WHERE id=$1 AND user_id=$2`, with an explicit elevated-role branch where staff must act on another student's row. Apply the same review to exports, reports, certificates, and attendance records whose identifier can be supplied by the browser.

### Admin dashboard and dynamic branding configuration

The primary administration surface is `handlers/wl_admin.py`, rendered with Tornado templates below `template/wl_admin/` and legacy static assets under `static/js/wl_admin/`/the broader static tree. It is a server-rendered legacy web application using the repository's Tornado-template, jQuery, Bootstrap, and AngularJS-era ecosystem; it is not the React 17/18 portal bundle.

The admin inherits the `r_data`/`eg_hosttable_meta` request context established by `BaseHandler`. That cached record supplies institution name, logos, favicon, social/SEO settings, homepage data, and feature decisions. Initialization decodes JSON homepage slider/banner/masthead values and caches flags including customized pages, PDF/dynamic-test behavior, coupons, calendars, portal/test-series disablement, and homepage/UI toggles. The cache refresh/broadcast route updates running application listeners after configuration changes, rather than making every template resolve white-label metadata from PostgreSQL.

The public portal intentionally mixes stacks: legacy server templates/AngularJS, the React 17 `react_frontend` build, and the React 18 `react_frontend_shaman` mobile/L2 build. The latter coexist through server selection, same-origin relative APIs, and iframe shells; dynamic homepage templates use `srcdoc`/GrapeJS-style content backed by tenant JSON/HTML media. There is no evidence of module federation or a shared runtime component registry.

### Background work and messaging

The app uses Tornado coroutines, asyncpg, and aiohttp for non-blocking database/network work, but it does **not** declare Celery, RQ, RabbitMQ, Kafka, Redis queueing, or a general durable worker service. Instead it uses several focused mechanisms:

| Work | Implementation | Operational implication |
| --- | --- | --- |
| Email | `settings.sendMailNotification()` either awaits a notification task or schedules it with `asyncio.ensure_future()`. Provider adapters use async HTTP where available and a `ThreadPoolExecutor(max_workers=20)` for blocking Gmail/SMTP-style work. | This avoids blocking SMTP on the IOLoop, but fire-and-forget work is not a durable queue and can be lost on process restart. |
| Pluggable/document imports | Helper code validates queue/session state then starts `handlers/services/pluggable_import.py` or document import processing using `subprocess.Popen`. | OS child processes isolate imports from a web request; capacity is filesystem/session controlled rather than broker-backed. |
| Test evaluation | A database queue (`eg_test_evaluation_queue`) is claimed with `FOR UPDATE SKIP LOCKED`, marked evaluating, processed through an asyncio worker task, then deleted or marked failed; the inspected path limits active work to five. | This is the strongest durable queue-like pattern present. |
| Scheduled notifications and maintenance | `handlers/upstream_broadcaster.py` polls due cron work and launches Firebase utilities; `util/crontab` invokes host-level maintenance scripts. | Do not run the same schedules on multiple nodes unless a specific script has a distributed single-run guard. |

No generic asynchronous CSV-export service was found. Some exports are API/browser driven. Async handlers do not magically offload CPU, PDF-byte writes, or synchronous filesystem processing, so new large exports should use a durable job record/worker and a secure download handoff.

### Generated files, static media, and secure download posture

Tornado serves its configured `static_path` through `EgStaticFileHandler`; Nginx proxies the application and rewrites the manifest/service-worker shortcuts. `getWhitelabelClientMediaLocation()` maps a client/category pair to a tenant-specific directory (client ID plus a fixed suffix) for report PDFs, certificates, uploads, books, custom pages, homepage assets, menus, and related media. `saveImageFileUsingFileHandle()` chooses that directory, retains the supplied extension, randomizes the filename with a UUID, and writes the bytes.

`TestReportDataForPdf` is the significant server-side generation flow: it reads the current tenant's test/report data, POSTs payload to the hard-coded external service `http://20.186.96.102/get_test_report_pdf`, writes `report_<current_user>_<report_id>.pdf` in the tenant `pdf_reports` directory, and returns `report_file_path` as JSON. It is not a streaming attachment/download controller. Conversely, `admin.GetQuestionPDF` fetches question data and renders browser templates; it does not itself create a PDF file.

The repository does not show a generic authenticated download handler with a file token, `Content-Disposition`, signed local URL, or an ACL re-check at download time. Dropbox media uses `getDropboxTempLink()` and provider-issued expiring links, which is the explicit expiring-link control found. For locally stored media, directory segregation and UUID filenames are useful routing/obscurity measures but should not be treated as authorization; actual reachability depends on the deployment static/media mapping. The upload helper also does not demonstrate centralized MIME/content validation, so enforce it at an upload boundary if the proxy/storage layer does not already do so.

### Command and migration execution conclusion

The repository has no root package task runner, Makefile, Docker compose file, or ordered migration framework. The two CRA projects define their own `start`, `test`, `build`, `eject`, and post-build copy scripts; run `npm run build` to place a verified production build under the Tornado static deployment target. `util/createTables.py` is bootstrap/provisioning code. The 520 files in `util/single_run_script_changes/` are individually named historical schema/data changes, not an ordered batch: inspect SQL, client/global scope, arguments, idempotence, backups, and rollback before selecting a single script. `util/crontab` is the source of recurring Zoom, Dropbox, package, content, notification, cache, and operational-maintenance jobs, intended for the one configured scheduler host. `util/create_react_build.py` contains destructive Git operations and hard-coded paths; it must not be run casually on a developer or production checkout.
