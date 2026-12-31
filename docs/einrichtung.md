# Einrichtung – Schritte von Hand (einmalig)

Diese Schritte erledigst du selbst. Claude Code darf weder deployen noch
veröffentlichen noch Einstellungen bei GitHub oder Cloudflare ändern.

## 1. GitHub

Organisation: **`homegrown-web`** (ADR 0005)
(GitHub Free). Zwei Inhaber, Passkeys,
2FA für alle Mitglieder erzwingen.

Es gibt zwei Stufen. Stufe A kostet nichts und reicht, bis das Grundgerüst
steht. Spätestens vor Phase 3 (echte Inhalte, Dev-Site für andere) kommt
Stufe B.

### Stufe A – privat, ohne Deployments (Phase 0–2)

Was GitHub Free in privaten Repos **nicht** bietet: Rulesets und geschützte
Branches, Environments mit eigenen Secrets und Schutzregeln, CodeQL, Secret
Scanning mit Push Protection. Actions sind auf 12 $ Rechenzeit pro Monat
begrenzt (grob 50 volle CI-Läufe). Deshalb:

1. Repo `schwaebisches-salonensemble` **privat** anlegen.
2. Branch `dev` anlegen und als **Standard-Branch** setzen.
3. Repo-Einstellungen → Pull Requests wie in Stufe B, Punkt 3.
   „Automatically delete head branches“ schon jetzt an: `dev` ist als
   Standard-Branch geschützt, auch ohne Ruleset.
4. Repo-Variable `DEPLOYS_ENABLED=false`. Damit laufen nur die Prüfjobs; kein
   Workflow braucht Cloudflare-Secrets. **Keine Secrets anlegen.**
5. Billing → Spending limit für Actions auf **0 $** lassen. Ist das Budget
   aufgebraucht, stoppt CI bis zum Monatsanfang, statt Geld zu kosten.
6. Ersatz für die fehlenden Schutzregeln:
   - Claude Code darf `dev`/`main` nicht pushen (Regeln in
     `.claude/settings.json`). Das ist nur clientseitig; siehe „`/feature`
     und Stufe B“ unten.
   - Du mergst nur PRs mit grünem `ci-ok` – Disziplin statt Ruleset.
   - Der Job `compliance` sucht mit gitleaks in der **ganzen Historie** nach
     Secrets; das muss grün sein, bevor das Repo öffentlich wird.
7. Lokal prüfen statt Dev-Site: `pnpm build && pnpm preview`.
8. Labels anlegen: `needs-design`, `ready-for-architect`, `small`, `content`
   (Issues → Labels oder `gh label create`).
9. Minuten sparen: kleine, fertige PRs statt vieler Zwischen-Pushes.

### Redaktion (pro Seite, jederzeit)

1. Privates Repo `homegrown-web/<site>-editorial` anlegen, z. B.
   `homegrown-web/salonensemble-editorial`. Kein CI, keine Secrets.
2. Darin `voice.md` (Stilprofil) und den Ordner `examples/`.
3. Autor:innen bekommen Schreibrecht nur auf dieses Repo. Andere Seiten sehen
   sie nicht.
4. Keine personenbezogenen Daten im Repo.

### Stufe B – öffentlich, mit Deployments (ab Phase 3)

**`/feature` und Stufe B:** `/feature` pusht und öffnet PRs ohne Rückfrage.
In Stufe A schützen nur einfache Regeln in `.claude/settings.json` vor Pushes
auf `dev`/`main`, auf Client-Seite; ab Stufe B tun es die Rulesets. Das reicht,
solange `DEPLOYS_ENABLED=false` ist: Ein versehentlicher Push deployt nichts
und lässt sich mit einem Revert-PR zurücknehmen. Spätestens bevor
`DEPLOYS_ENABLED=true` gesetzt wird, muss Stufe B mit den Rulesets stehen.
Die Claude-App und dein eigenes Konto stehen dann in **keiner** Bypass-Liste,
sonst schützt das Ruleset nicht gegen Pushes aus einer Claude-Session.

1. Vorher: `compliance` grün (REUSE, Lizenzen, gitleaks über die Historie),
   README und `SECURITY.md` vorhanden. Dann Settings → Danger Zone →
   **Change visibility → Public**.
2. Ab jetzt sind Actions-Minuten frei, Rulesets, Environments, CodeQL und
   Secret Scanning verfügbar.
3. Repo-Einstellungen → Pull Requests:
   - Squash-Merge und Merge-Commit erlauben, Rebase-Merge aus.
   - „Allow auto-merge“ an.
   - „Automatically delete head branches“ **an**: Feature-Branches verschwinden
     nach dem Merge. `dev` bleibt, weil es der Standard-Branch ist und ab
     Stufe B das `dev`-Ruleset das Löschen verbietet. Nach dem ersten
     Release-PR `dev` → `main` prüfen, dass `dev` noch existiert; falls nicht,
     im gemergten Release-PR „Restore branch“ klicken.
4. Rulesets:

   | Ruleset | Ziel | Regeln | Bypass |
   |---|---|---|---|
   | `main` | Branch `main` | PR erforderlich (0 Approvals), Status-Checks `ci-ok` und `dev-verified`, kein Force-Push, kein Löschen, lineare Historie **aus** | niemand |
   | `dev` | Branch `dev` | PR erforderlich, Status-Check `ci-ok`, kein Force-Push, kein Löschen | niemand |
   | `tags` | Tags `v*` | kein Löschen, kein Update (Tags sind unveränderlich) | niemand |

   „Require branches to be up to date“ auf `main` **nicht** setzen (siehe ADR 0001).
5. Environments:
   - `dev`: Secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`,
     `CF_ACCESS_CLIENT_ID`, `CF_ACCESS_CLIENT_SECRET`; Variable `DEV_URL`.
   - `production`: Secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`;
     Deployment-Branch nur `main`. `PROD_URL` gehört nicht hierher, siehe
     Punkt 6.
   - `production`, Anbieterangaben für Impressum und Datenschutz (#160, #220):
     Secrets `PROVIDER_NAME` (Vor- und Nachname), `PROVIDER_STREET` (Straße
     und Hausnummer), `PROVIDER_CITY` (PLZ und Ort),
     `PROVIDER_TAX_ID` (USt-IdNr. oder W-IdNr., beide beginnen mit `DE`; nie
     die normale Steuernummer oder die persönliche Steuer-ID). Unter Settings →
     Environments → `production` → Environment secrets eintragen, nie als
     Variable (Logs eines öffentlichen Repos sind öffentlich, nur Secrets
     werden maskiert). Fehlt einer, bricht der Produktions-Build ab und nennt
     den Namen. Nach einem Umzug das Secret ändern und `deploy-prod` von Hand
     starten (Actions → deploy-prod → Run workflow).
6. Repo-Variablen: `DEPLOYS_ENABLED=true`, `NIGHTLY_REBUILD=false`
   (Julia: `true`), `PROD_URL` (Adresse der Produktion mit `https://`).
   `PROD_URL` nicht im Environment `production` anlegen: Der Rauchtest in
   `deploy-prod` und der wöchentliche `live-check` laufen ohne Environment
   und bekämen einen leeren Wert.
7. Security: Secret Scanning mit Push Protection, Private Vulnerability
   Reporting, Dependabot-Alerts an. CodeQL Default Setup. Renovate öffnet
   Sicherheits-PRs mit dem Label `security` (ADR 0007); Dependabot selbst
   öffnet keine Update-PRs (Dependabot security updates aus lassen).
   Danach ein Issue für `actions/dependency-review-action` auf PRs nach `dev`
   anlegen: `allow-licenses` aus `scripts/allowed-licenses.json`,
   `fail-on-severity: high`.
8. Renovate-App für die Organisation installieren (geht auch schon in Stufe A).

Diese Seite hat kein CMS (ADR 0008). Seiten mit CMS brauchen zusätzlich das
Team `redaktion` mit Bypass auf dem `dev`-Ruleset, eine OAuth-App und
`AUTO_PROMOTE_CONTENT`; diese Schritte entstehen mit Julias Seite in ihrem Repo
(#38, ADR 0012).

Hinweis: Wer die Historie des privaten Repos nicht veröffentlichen will, legt
stattdessen ein neues öffentliches Repo an und überträgt einen Squash-Stand.
Für dieses Projekt nicht nötig, solange gitleaks grün ist.

## 2. Cloudflare (Konto des Ensembles)

1. API-Token mit der Vorlage „Edit Cloudflare Workers“, nur dieses Konto,
   mit Ablaufdatum. In beide GitHub-Environments eintragen.
2. Zero Trust aktivieren (Free). One-time PIN als Login-Methode.
3. Worker `schwaebisches-salonensemble-dev` einmal deployen lassen (CI), dann unter
   Workers → `schwaebisches-salonensemble-dev` → Settings → Domains & Routes → workers.dev
   „Enable Cloudflare Access“. Policy: deine Adresse plus die Adressen fürs
   Abnahme-Team.
4. Service Token anlegen (Zero Trust → Access → Service Auth) und in derselben
   Policy als „Service Auth“ erlauben. Client-ID und Secret ins Environment `dev`.
5. Nach dem DNS-Umzug: `dev.schwaebisches-salonensemble.com` als Custom Domain
   des Dev-Workers und als Access-Anwendung mit derselben Policy.
6. Email Routing: das private Posteo-Postfach der verantwortlichen Person als
   Ziel verifizieren und `kontakt@schwaebisches-salonensemble.com` dorthin
   weiterleiten (#209).
7. Worker-Secrets für das Anfrageformular (#54), je Worker einmal setzen,
   sobald CI ihn zum ersten Mal deployt hat:
   - `ENQUIRY_TO`: Empfänger der Anfragen. Muss als Zieladresse in Email
     Routing verifiziert sein (Schritt 6). Für `schwaebisches-salonensemble-dev` deine
     eigene Adresse, für `schwaebisches-salonensemble` das private
     Posteo-Postfach der verantwortlichen Person.
   - `ENQUIRY_FROM`: Absender auf der eigenen Domain, z. B.
     `anfrage@schwaebisches-salonensemble.com`. Erst nach dem DNS-Umzug
     möglich, weil Email Routing für diese Domain aktiv sein muss.

   Im Dashboard unter Workers → Worker wählen → Settings → Variables and
   Secrets → Add, Typ „Secret“. Oder im Ordner `site/`:
   `npx wrangler secret put ENQUIRY_TO --env dev` (Dev-Worker) bzw. ohne
   `--env dev` (Produktion), ebenso für `ENQUIRY_FROM`. Die Werte gehören
   weder ins Repo noch in GitHub; CI-Deployments lassen sie unverändert.
   Fehlen sie, landet jede Anfrage auf der Fehlerseite. Turnstile ist
   vorerst nicht vorgesehen (#54).

## 3. Vorlagen-Repo `homegrown-web/site-template` (Phase 5)

Aus diesem Repo entstehen neue Seiten, und seine Änderungen kommen als PR in
die Seiten (ADR 0012). Kein npm-Konto nötig.

1. Repo `site-template` **öffentlich** anlegen (Code ist MIT), mit `main` als
   einzigem Branch. Es deployt nichts, also gibt es weder `dev` noch Secrets
   noch Environments. Zwei Rulesets ohne Bypass:
   - `main`: PR erforderlich (0 Approvals), Status-Check nur `ci-ok`, kein
     Force-Push, kein Löschen. **Nicht** `dev-verified`: Diesen Status setzt
     nur ein Deployment der Dev-Site, er käme hier nie an.
   - `tags` wie oben.
2. Renovate-App auch für dieses Repo und jede neue Seite freigeben.
3. Neue Seite erzeugen, Fragen beantworten, als neues Repo pushen, dann
   Abschnitt 1 und 2 für diese Seite:
   `pipx run --spec copier==<version> copier copy gh:homegrown-web/site-template <ordner>`
   Künftig bringt die Vorlage diese Anleitung selbst mit, und der Skill
   `/setup` legt sie im neuen Repo als Issues an (`docs/plan.md`, Phase 5).

## 4. Claude Code (dein Rechner)

1. `gh auth login`, `jq` installieren.
2. Matt Pococks Skills auf Benutzerebene installieren (laut README):
   `claude plugin install mattpocock-skills@claude-plugins-official`,
   danach im Repo `/setup-matt-pocock-skills` mit GitHub Issues als Tracker.
3. Im Repo: `chmod +x .claude/hooks/*.sh`.
4. `claude --debug` starten und nach „does not recognize or apply“ suchen;
   `/doctor` ausführen. Unbekannte Felder in Agent-Dateien werden sonst still
   ignoriert.
5. Erster Prompt im Planungsmodus: siehe unten.

```
Read CLAUDE.md, docs/plan.md and docs/adr/, then look at
design/salonensemble/reference/*.png and docs/templates/.
Plan phase 1 ("Fundament") only: scaffold the pnpm workspace
(site), wire every pnpm script used in .github/workflows,
the Playwright projects (local, deployed with Access headers, smoke) and
the wrangler config. List assumptions and questions. No code yet.
```
