<!-- This file is the source of the plan, including its diagrams (Mermaid). It started as an export of a Claude Docs draft on 13 Dec 2026; that draft is no longer maintained. -->
# Plan: Kleine Webseiten aus gemeinsamer Vorlage – Salonensemble, Julia Werner und weitere

Dec 13, 2026 · @Matthias

Die Seite des Schwäbischen Salonensembles wird als erste statische Astro-Seite auf Cloudflare gebaut, mit CI-Deployments. Aus ihr entsteht eine Vorlage, aus der danach Julia Werners Seite und weitere kleine Seiten erzeugt werden (ADR 0012). Laufende Kosten:&#32;

## Auf einen Blick

Jede Seite ist ein eigenes Repo mit eigenem Design; die gemeinsame Technik kommt aus einer Vorlage, deren Änderungen als PR nachkommen. Die Seiten sind statisch, schnell, ohne Cookies und kommen ohne Datenbank aus.

| Bereich | Entscheidung |
| --- | --- |
| Framework | Astro 7, rein statischer Build, TypeScript strict, CSS Custom Properties, kein Tailwind |
| Hosting | Cloudflare Workers mit Static Assets; Worker nur für das Formular und, wo es ein CMS gibt, für die CMS-Anmeldung |
| Deployment | GitHub Actions mit Wrangler: geschützte Dev-Site aus `dev`, Produktion aus `main` nur nach bestandenen Tests |
| Code-Struktur | ein Repo je Seite, erzeugt aus der Vorlage `homegrown-web/site-template`; Updates der Vorlage als PR (Copier, ADR 0012); kein gemeinsames Paket |
| Inhalte | Dateien im Git; Sveltia CMS nur, wo Inhalte regelmäßig gepflegt werden (Julia), sonst per PR (ADR 0008); keine Content-API |
| Texte | schreiben die Künstler:innen bzw. Inhaber selbst; Stilprofil in einem privaten Repo je Seite |
| Sprachen | Deutsch unter `/`, weitere Sprachen unter `/en/` usw.; jede Seite darf einsprachig bleiben |
| Barrierefreiheit | Ziel WCAG 2.2 AA, geprüft in der CI, begründete Ausnahmen erlaubt |
| Lizenzen | Code MIT; Inhalte, Fotos, Design alle Rechte vorbehalten; REUSE und Lizenzprüfung in der CI |
| Namen | alles Technische englisch; GitHub-Organisation `homegrown-web` |
| Domain | Cloudflare Registrar, Inhaber ist die jeweilige Person oder Gruppe |
| Kosten | nur Domains, rund 10 USD je .com und Jahr |

Domain-Inhaber und Impressums-Verantwortlicher für das Ensemble ist Matthias Werner. Weitere Domains sind vorerst nicht geplant. Die Entscheidungen sind als ADR in `docs/adr/` festgehalten.

## Design Salonensemble

Verbindlich für den ersten Bau war `Startseite - hell.dc.html` aus dem Claude-Design-Export vom 11.12.2026; heute ist der Code maßgeblich. Die Seite wurde danach neu gebaut; die alte WordPress-Seite wird nicht übernommen.

- Die Datei, die Fotos aus `uploads/` und Referenz-Screenshots liegen unter `design/salonensemble/` im Repo. Vorstufen aus dem Export (dunkle Fassung, Hero-Varianten, großes Bundle) bleiben draußen.
- Die Datei läuft auf einer React-Laufzeit von Claude Design. Sie ist Vorlage für Texte, Abstände, Aufbau und Daten, nicht für Code.
- Ihre Datenlisten (Anlässe, Zitate, Titel, Programme, Referenzen, Fakten, Schritte, Mitglieder) werden Content Collections. Ein CMS bekommt das Ensemble nicht, weil sich die Inhalte nach dem Start nicht ändern (ADR 0008); Änderungen kommen als PR.
- Texte aus dem Entwurf gelten als Entwurf (`draft: true`), bis jemand aus dem Ensemble sie bestätigt. Mit `*` markierte Angaben bleiben markiert.
- Von WordPress.com wird nur gesichert: Export, Medien und die Liste der alten URLs. Gebraucht werden daraus nur die Hörbeispiele (WAV, vor dem Commit in komprimiertes Audio wandeln).

**Design-Tokens**

| Token | Wert | Verwendung |
| --- | --- | --- |
| Seite | #FFFFFF | Grundfläche |
| Fläche | #F7F1E8 | Bänder, Formularbereich, Fußzeile |
| Text | #2B241F | Fließtext; Abstufungen als rgba(43,36,31, …) |
| Akzent | #89692E | Überzeilen, Preise, Fokusrahmen |
| Aktion | #94191B | Knöpfe, gewählte Auswahlfelder |
| Link | #7C1618 | Links |
| Gold auf Foto | #E8B84B | Hero-Schrift über dem Bild |
| Elfenbein | #F0E7DA | Text auf dunklen Flächen |
| Rand | #918A84 | Ränder von Auswahlfeldern und Feldern, mindestens 3:1 |
| Schriften | Playfair Display, Jost (#151) | Überschriften, Fließtext; über die Fonts-API von der eigenen Domain |

**Aufbau der Startseite**

1. Kopfzeile mit Sprungnavigation und Aktion „Anfragen“
2. Hero „Ein Abend, der nachklingt“ mit Aktion „Anlass & Termin prüfen“
3. Faktenband: 2015 Gründung, Besetzungsgröße, Süddeutschland inklusive Anfahrt
4. Anlässe & Preise: fünf Karten mit Besetzung, Spieldauer, Honorarspanne und Anfrage-Knopf
5. Stimmen: Presse- und Kundenzitate
6. Hören: YouTube mit Zwei-Klick, drei Hörbeispiele, drei Programme mit Titellisten
7. Referenzen: Fotokarten und Tabelle Anlass, Auftraggeber, Besetzung
8. Rahmen & Ablauf: sechs Fakten, drei Schritte bis zum Vertrag
9. Ensemble: Gruppenfoto, acht Mitglieder mit Namen und Rollen
10. Anfrageformular mit Auswahlfeldern für Anlass, Budget und Besetzung
11. Fußzeile; auf dem Handy eine feste Leiste „Verfügbarkeit anfragen“

Dazu Impressum und Datenschutz als eigene Seiten. Die Auswahlfelder sind echte Radio-Buttons im Chip-Stil; ein Klick auf „Hochzeit anfragen“ wählt den Anlass per URL-Parameter vor. Personen haben ein optionales Feld `website`, weil zwei Mitglieder eigene Seiten haben.

**Weiterleitungen (301)**, damit alte Links und Suchergebnisse weiter funktionieren:

| Alte URL | Ziel |
| --- | --- |
| `/das-ensemble/` | `/#ensemble` |
| `/repertoire/` | `/#hoeren` |
| `/galerie/` | `/#referenzen` |
| `/kontakt/` | `/#anfrage` |
| `/impressum/` | bleibt |
| `/impressum/datenschutz/` | `/datenschutz/` |

## Architektur

Alles Technische, was mehrere Seiten brauchen, steckt in der Vorlage; das Aussehen gehört der Seite. Eine neue Seite ist damit ein neues Repo mit eigenem Design und vertrauter Technik. Geteilt wird vor allem die Arbeitsumgebung, weniger der Code der Seiten (ADR 0012).

**Eine Vorlage für die Technik, je Seite eigenes Design, Repo und Konto**

```mermaid
flowchart TB
  tpl["<b>Vorlage homegrown-web/site-template</b><br/>CI · Renovate · Skills und Agenten · Prüfskripte<br/>gemeinsame Helfer · Astro-Grundgerüst"]

  subgraph salon["Salonensemble"]
    direction TB
    rs["<b>Repo Salonensemble</b><br/>eigenes Design · Inhalte"]
    cs["<b>GitHub Actions</b><br/>Prüfen · Dev-Site · Produktion"]
    fs["<b>Cloudflare-Konto</b> (gehört dem Ensemble)<br/>Worker, Static Assets<br/>Domain, Mail-Routing"]
    rs --> cs --> fs
  end

  subgraph julia["Julia Werner"]
    direction TB
    rj["<b>Repo Julia Werner</b><br/>eigenes Design · Inhalte"]
    cj["<b>GitHub Actions</b><br/>Prüfen · Dev-Site · Produktion"]
    fj["<b>Cloudflare-Konto</b> (gehört Julia Werner)<br/>Worker, Static Assets<br/>Domain, Mail-Routing<br/>/admin: Sveltia CMS"]
    rj --> cj --> fj
    fj -. "CMS-Änderung als Commit" .-> rj
  end

  subgraph next["Weitere Seite (später)"]
    direction TB
    rn["<b>Repo weitere Seite</b><br/>z. B. Hof, aus der Vorlage"]
    cn["<b>GitHub Actions</b><br/>dieselben Workflows"]
    fn["<b>Cloudflare-Konto</b> (gehört den Inhabern)<br/>Static Assets, Domain<br/>Worker nur mit Formular"]
    rn -.-> cn -.-> fn
  end

  tpl -- "erzeugt das Repo, danach Update-PRs" --> rj
  tpl -- "Update-PRs, erst nach dem Go-live" --> rs
  tpl -.-> rn
```

Ein CMS gibt es nur, wo Inhalte regelmäßig gepflegt werden, zunächst bei Julia (ADR 0008). Seine Änderungen laufen als Commit ins Repo und nehmen denselben Weg durch die Pipeline wie Code. Auf den anderen Seiten kommen Textänderungen als PR.

**Vorlage `homegrown-web/site-template`** (öffentlich, nur Technik, MIT-Lizenz, ohne Schriften, Logos, Fotos und Texte einer Seite):

- **Dateien der Vorlage**, die Updates bekommen und nur dort geändert werden: CI-Workflows, Renovate-Regeln, Skills, Agenten, Hooks und Rechte für Claude Code, Prüfskripte, allgemeine Regeln und Fakten, Anleitung zur Einrichtung.
- **Gemeinsame Helfer**, ebenfalls mit Updates: Sperre für Platzhalter und Entwürfe, Kontrastprüfung, Metadaten (Meta- und OG-Tags, Sitemap, `robots.txt`, JSON-LD), Zwei-Klick-Video, Sicherheits-Header, Anbieterangaben, Aufbau der Seiten Impressum und Datenschutz, Links in Texten. Sie liefern Struktur, Barrierefreiheit und Verhalten; Farben, Formen und Anordnung kommen von der Seite.
- **Startpunkte**, die einmal erzeugt werden und danach der Seite gehören: Astro-Grundgerüst, Tokens, `wrangler.jsonc`, Angaben zur Seite, Texte für Impressum und Datenschutz nur als `[PLACEHOLDER]`, mit den Platzhaltern `{{PROVIDER_…}}` für die Anbieterangaben. Die echten Rechtstexte schreibt jede Seite selbst.
- **Nicht in der Vorlage:** was nur eine Seite braucht. Das Anfrageformular bleibt beim Ensemble; Kalender, Repertoire und CMS entstehen in Julias Repo.

**Site-Repo**, je Seite:

- `site.config.ts`: Name, Domain, Sprachen, Kontakt, Social-Links, schema.org-Typ, aktive Module
- `src/styles/`: Tokens in drei Ebenen (Rohwerte, Bedeutungen wie `--color-action`, Komponenten-Variablen); gemeinsame Helfer kennen nur die Bedeutungs-Ebene
- `src/components/` und `src/pages/`: eigene Abschnitte und Seiten; Aufbau von Impressum und Datenschutz kommt aus der Vorlage, der Text aus `src/content/`
- `src/content/`: alle Inhalte, je Sammlung und Sprache ein Ordner
- `public/admin/`, nur auf Seiten mit CMS: Sveltia CMS, Konfiguration aus den Zod-Schemas erzeugt, damit Schema und CMS nicht auseinanderlaufen
- `design/`: der erste Entwurf (historisch) und Handoff-Pakete aus Claude Design
- `worker/`, höchstens zwei Routen: `/api/enquiry` (Formular) und, nur auf Seiten mit CMS, `/oauth/*` (CMS-Anmeldung). Eine Seite ohne beides braucht keinen Worker. Seiteneffekte wie Mailversand, Speicher und Uhrzeit werden hineingereicht; das hält den Code testbar und Anbieter austauschbar.
- `wrangler.jsonc`, Weiterleitungen, `CLAUDE.md`, die Dateien der Vorlage und `.copier-answers.yml` mit ihrer Version

**Inhaltstypen**

| Typ | Kernfelder | Salonensemble | Julia Werner |
| --- | --- | --- | --- |
| Site-Einstellungen | Name, Claim, Kontakt, Social | ja | ja |
| Person | Name, Rolle, Porträt, Vita, Website | acht Mitglieder | Vita als Hauptinhalt |
| Angebot | Anlass, Besetzung, Dauer, Honorarspanne | fünf Anlässe | nein |
| Programm | Titel, Komponist, Kategorie | drei Programme | Repertoire: Partien, Oratorium, Lied |
| Termin | Datum, Uhrzeit, Werk, Komponist, Leitung, Ensemble, Ort, Ticketlink, Art | später möglich | Konzertkalender mit Archiv |
| Galeriealbum | Titel, Produktion, Jahr, Bilder mit Alt-Text und Bildrechten, Auswahl fürs Portfolio | Referenzfotos | viele Alben |
| Video | Titel, Quelle (YouTube-ID oder Datei), Produktion, Datum | ein Video | viele Videos |
| Audio | Titel, Komponist, Datei | drei Hörbeispiele | optional |
| Zitat | Text, Quelle, Datum, Anlass | Stimmen | Pressestimmen |
| Referenz | Anlass, Auftraggeber, Besetzung, Foto | ja | nein |
| Blogbeitrag | Titel, Datum, Text, Bild | optional | optional |

**Regeln**

- Was zwei Seiten wirklich brauchen, wandert in die Vorlage, vorher nichts. Gestaltung bleibt in der Seite, auch wenn sie sich ähnelt.
- Was nur eine Seite braucht, entsteht in ihrem Repo, Logik und Gestaltung getrennt. So lässt es sich später in die Vorlage übernehmen.
- Dateien der Vorlage werden nur in der Vorlage geändert. Jede neue Version kommt als eigener PR in die Seiten und wird nie automatisch gemergt, weil sie Schutzregeln ändern kann.
- Ein Repo je Seite, weil GitHub Schreibrechte nur pro Repo vergibt: So bearbeitet das Ensemble nicht versehentlich Julias Seite, und jede Seite lässt sich ihren Inhabern übergeben.
- Bewusst nicht: Content-API oder Headless-CMS mit Server, Backend for Frontend, Server-Rendering pro Anfrage, Micro-Frontends, State-Management.

## Mehrsprachigkeit und Barrierefreiheit

Jede Seite kann mehrsprachig werden, ohne dass sich Aufbau oder Code ändern. Barrierefreiheit ist ein festes Ziel, aber keine Rechtspflicht.

**Mehrsprachigkeit**

- Deutsch liegt unter `/`, weitere Sprachen unter `/<sprache>/`, etwa `/en/`. Eine Seite darf einsprachig bleiben.
- Adressen werden übersetzt, etwa `/anfrage/` und `/en/enquiry/`; ein Schlüssel im Inhalt verbindet die Fassungen.
- Inhalte liegen je Sammlung und Sprache in eigenen Ordnern; auf Seiten mit CMS pflegt Sveltia sie nebeneinander. Fehlt eine Übersetzung, gibt es die Seite in dieser Sprache nicht. Es gibt keine automatischen Ersatztexte.
- Komponenten enthalten keine Texte. Besuchertexte kommen aus den Inhalten oder den UI-Texten der Seite.
- Jede Seite setzt `lang`, `hreflang` mit `x-default`, Sitemap-Verweise und Datums- und Zahlenformate je Sprache. Der Sprachumschalter führt zur übersetzten Seite oder zur Startseite der Sprache.
- Nicht vorgesehen: Schrift von rechts nach links, eigene Domains je Sprache, Übersetzungswerkzeuge.

**Barrierefreiheit**

- Ziel ist WCAG 2.2 Stufe AA, die Grundlage der BITV 2.0.
- Für diese Seiten gilt keine Rechtspflicht. Es sind keine öffentlichen Stellen, und eine reine Informationsseite ist keine Dienstleistung im Sinne des BFSG. Kleinstunternehmen, die Dienstleistungen erbringen, sind ohnehin ausgenommen ([IHK Schwaben](https://www.ihk.de/schwaben/produktmarken/beratung-und-service/recht-und-steuern/digitalisierung-und-e-commerce/barrierefreiheitsstaerkungsgesetz-6292836)). Bei Seiten für Dritte mit Online-Verkauf an Verbraucher wird das neu geprüft.
- CI-Schritt `test:a11y`: axe prüft jede Seite in jeder Sprache. Schwere Befunde (`critical`, `serious`) blockieren, leichte werden gemeldet. Ausnahmen stehen mit Begründung und Issue in `tests/a11y-exceptions.ts`.
- Ein Test prüft die Kontraste der Farb-Tokens: mindestens 4,5:1 für Fließtext, 3:1 für große Schrift und Bedienelemente.
- Vor dem Go-live und bei neuen Seitentypen: ein Durchgang nur mit Tastatur, einer mit Screenreader, Zoom auf 200 %, reduzierte Bewegung.
- Nie: Overlay-Widgets für Barrierefreiheit, Farbe als einziges Signal, Text in Bildern, Medien mit Ton, die selbst starten.

**Formular- und Bedienmuster** nach dem KERN UX-Standard der Verwaltung, als Referenz ohne dessen Code oder Aussehen:

- sichtbare Beschriftung an jedem Feld, nie nur Platzhaltertext; eine Spalte
- „(optional)“ an freiwilligen Feldern statt Sternchen an Pflichtfeldern
- Hilfetexte per `aria-describedby`; passende `type`, `inputmode` und `autocomplete`
- bei Fehlern eine Übersicht oben mit Links zu den Feldern und die Meldung am Feld; Eingaben bleiben erhalten
- Prüfung beim Absenden, nicht beim Tippen; ohne JavaScript liefert der Worker dieselbe Fehlerseite
- Erfolgsseite mit dem nächsten Schritt; Knöpfe sagen, was sie tun; klare, kurze Sprache

## Hosting, CI und Deployments

Jede Seite ist ein Cloudflare Worker mit Static Assets und läuft in zwei Umgebungen: einer geschützten Dev-Site aus `dev` und der Produktion aus `main`. Nach `main` kommt nur, was auf der Dev-Site alle Tests bestanden hat (ADR 0001).

**Nach `main` kommt nur, was auf der Dev-Site bestanden hat**

```mermaid
flowchart LR
  feat["<b>Feature-Branch</b><br/>Claude Code<br/>Tests zuerst, Review"]
  prdev["<b>PR nach dev</b><br/>Pflicht: ci-ok<br/>Squash-Merge"]
  cms["<b>Sveltia CMS</b><br/>nur Seiten mit CMS<br/>Inhalte direkt auf dev"]
  dev["<b>Branch dev</b><br/>Standard-Branch<br/>Deploy nach ci-ok"]
  devsite["<b>Dev-Site</b><br/>hinter Access<br/>E2E, axe, Header"]
  release["<b>Release-PR</b><br/>dev → main<br/>ci-ok + dev-verified"]
  main["<b>Branch main</b><br/>nur Merge-Commits aus dev"]
  prod["<b>Produktion</b><br/>Deploy<br/>Rauchtest"]

  feat --> prdev --> dev --> devsite
  cms --> dev
  devsite -- "dev-verified" --> release --> main --> prod
```

Hotfixes nehmen denselben Weg.

**Hosting**

- Statische Dateien liefert Cloudflare ohne Worker-Aufruf aus. Der Worker läuft nur für `/api/*` und, auf Seiten mit CMS, `/oauth/*` (`assets.run_worker_first`).
- Grenzen im kostenlosen Tarif: 100.000 Worker-Aufrufe pro Tag, 20.000 Dateien pro Version, 25 MiB pro Datei ([Limits](https://developers.cloudflare.com/workers/platform/limits)). Für diese Seiten ist das weit entfernt.
- Weiterleitungen und Header kommen als `_redirects` und `_headers` aus dem Build.
- Die Domain hängt als Custom Domain direkt am Worker; die Zone liegt im selben Cloudflare-Konto.

**Zwei Stufen für die Repos**

| Stufe | Wann | Sichtbarkeit | Deployments | Schutz |
| --- | --- | --- | --- | --- |
| A | Phase 0 bis 2, bis das Grundgerüst steht | privat | keine (`DEPLOYS_ENABLED=false`), Vorschau lokal | CI-Prüfungen, Push-Sperre in Claude Code, gitleaks über die ganze Historie |
| B | ab Phase 3 | öffentlich | Dev-Site und Produktion | Rulesets, Environments mit eigenen Secrets, CodeQL, Secret Scanning |

In Stufe A kostet GitHub nichts, begrenzt Actions aber auf 12 USD Rechenzeit im Monat (grob 50 volle CI-Läufe). Das Ausgabenlimit bleibt bei 0 USD. Rulesets, Deployment-Schutz und Secret Scanning gibt es in privaten Repos erst im Bezahltarif; öffentliche Repos bekommen sie und die Actions-Minuten kostenlos.

**Pipeline**

| Auslöser | Schritte | Ergebnis |
| --- | --- | --- |
| Pull Request nach `dev` | Compliance (REUSE, Lizenzen, gitleaks), statische Prüfungen, Unit-Tests mit Changed-Lines-Coverage, Worker-Tests, Build mit Budgets, Playwright, axe (`test:a11y`) | `ci-ok`, Squash-Merge möglich |
| Push auf `dev` (Merge oder CMS) | Inhaltswächter (nur Seiten mit CMS), alle Prüfungen, Deploy der Dev-Site, Playwright und Header-Prüfung gegen die Dev-Site | Status `dev-verified` |
| Pull Request `dev` → `main` | Quelle muss `dev` sein; Pflicht `ci-ok` und `dev-verified` | Merge-Commit möglich |
| Push auf `main` | Build, Deploy, Rauchtest gegen die Produktion | live; bei Fehler ein Issue |
| Nur Inhalt geändert, optional je Seite mit CMS | automatischer Release-PR und Merge nach `dev-verified` | CMS-Änderungen nach wenigen Minuten live |
| Nächtlich, nur Seiten mit Kalender | Neubau von Dev-Site und Produktion | Archiv und iCal-Feed aktuell |
| Wöchentlich | Live-Check: Seiten, Links, axe, Sicherheits-Header | Issue bei Fehler |
| Renovate, wöchentlich | Update-PRs nach `dev` | normaler Weg über die Dev-Site |

In Stufe A laufen nur die Prüfungen der ersten Zeile; alle Deploy-Jobs hängen an `DEPLOYS_ENABLED`.

**Regeln**

- Keine Vorschau je Pull Request: Die geschützte Dev-Site ist die Abnahmeumgebung.
- `dev` ist Standard-Branch. „Require branches to be up to date“ bleibt für `main` aus. Head-Branches löscht GitHub nach dem Merge automatisch; `dev` als Standard-Branch bleibt.
- Je Umgebung (`dev`, `production`) ein GitHub-Environment mit eigenen Secrets; API-Token nur mit „Workers Scripts: Edit“ im Konto dieser Seite.
- Auf Seiten mit CMS speichert das CMS auf `dev`. Ein Inhaltswächter stoppt den Dev-Deploy und öffnet ein Issue, wenn ein direkter Push etwas außerhalb der Inhaltsordner ändert.
- Rücksprung mit `wrangler rollback` oder Revert des Release-Merges; Hotfixes gehen ebenfalls über `dev`.
- Node-Version in `.nvmrc`, pnpm-Version im Feld `packageManager`.

**Dev-Site schützen**

- Die Dev-Site ist ein eigener Worker (`wrangler deploy --env dev`), erst unter workers.dev, nach dem DNS-Umzug unter `dev.<domain>`. Beide Adressen sitzen hinter Cloudflare Access ([One-Click Access](https://developers.cloudflare.com/changelog/2025-10-03-one-click-access-for-workers)).
- Freigegebene Personen bekommen einen Einmalcode per E-Mail ([One-time PIN](https://developers.cloudflare.com/cloudflare-one/identity/idp-integration/one-time-pin)); der Zugang lässt sich pro Person entziehen. Kostenlos bis 50 Nutzer.
- Die CI erreicht die Dev-Site über ein Access-Service-Token.
- Die Dev-Site setzt `noindex`, schickt Formular-Mails nur an den Betreuer mit „\[DEV\]“ im Betreff.
- Die Produktion ist nur unter der eigenen Domain erreichbar; ihre workers.dev-Adresse ist abgeschaltet.

## Domain, DNS und E-Mail

Domain und Cloudflare-Konto gehören den Inhabern der Seite, nicht dem Betreuer. Registriert wird bei Cloudflare Registrar zum Einkaufspreis, für .com derzeit rund 10,46 USD im Jahr ([Cloudflare](https://www.cloudflare.com/de-de/domains/)). Beide Domains sind .com; .de bietet Cloudflare Registrar nicht an.

**Eigentum und Zugang**

- Ein Cloudflare-Konto je Seite, angelegt mit einer Adresse der Inhaber. Der Betreuer wird als Administrator eingeladen ([Cloudflare-Doku](https://developers.cloudflare.com/fundamentals/manage-members/manage/)).
- Je Konto eine zweite Person mit Admin-Zugang.
- Passkeys oder Zwei-Faktor-Anmeldung überall; Wiederherstellungscodes im Passwortmanager der Inhaber.

**schwaebisches-salonensemble.com (heute bei WordPress.com)**

1. Bei WordPress.com Registrar, Inhaberdaten und Ablaufdatum prüfen; alle DNS-Einträge notieren, besonders MX und TXT.
2. Zone im Cloudflare-Konto des Ensembles anlegen und die importierten Einträge mit der Liste abgleichen.
3. Bei WordPress.com die Nameserver auf Cloudflare umstellen. Die alte Seite läuft weiter, solange die A-Einträge auf WordPress zeigen.
4. Email Routing einrichten: `kontakt@` an das private Posteo-Postfach der verantwortlichen Person, Zieladresse verifizieren. Das Formular braucht genau diese verifizierte Adresse.
5. Go-live: Worker als Custom Domain für die Hauptdomain, `www` leitet auf die Hauptdomain.
6. Nach vier bis sechs Wochen stabilem Betrieb: Transfer zu Cloudflare Registrar mit dem Auth-Code von WordPress.com; er dauert fünf bis sieben Tage ([WordPress.com](https://wordpress.com/support/domains/transfer-domain-registration/)). Erst danach das Abo kündigen.

**julia-werner.com (heute bei Wix)**

- Wix verschickt den Auth-Code nach „Transfer away from Wix“ an die Inhaber-E-Mail ([Wix-Hilfe](https://support.wix.com/en/article/can-i-move-my-wix-domain-to)).
- Cloudflare Registrar übernimmt nur Domains, die schon Cloudflare-Nameserver nutzen. Vorab klären, ob Wix die Nameserver-Änderung zulässt; sonst die Reihenfolge mit Julia abstimmen.

Für jeden Transfer gilt: Die Domain muss mindestens 60 Tage alt sein, darf in den letzten 60 Tagen nicht umgezogen sein, und die Transfersperre muss aufgehoben sein.

**E-Mail**

- Email Routing leitet kostenlos weiter; geantwortet wird aus dem privaten Posteo-Postfach.
- Antworten im Namen von `kontakt@` bräuchten Cloudflares Versand an beliebige Empfänger und damit den Workers-Bezahltarif ([Preise](https://developers.cloudflare.com/email-service/platform/pricing/)). Das ist eine spätere, optionale Entscheidung.
- SPF für das Routing, DKIM, DMARC mit `p=none` und Berichtsadresse.

Kommt später eine .de-Domain dazu, wird sie bei einem deutschen Registrar registriert und die Nameserver auf Cloudflare gesetzt.

## Formular, CMS und Datenschutz

Anfragen landen als E-Mail im Postfach, ohne Datenbank und ohne Formulardienst. Die Seiten setzen keine Cookies und brauchen kein Consent-Banner.

**Anfrageformular (`/api/enquiry` im Site-Worker)**

- Geprüft wird mit demselben Zod-Schema, das die Felder beschreibt. Aufbau und Fehlermeldungen folgen den Mustern im Abschnitt Barrierefreiheit; Texte gibt es je Sprache; die Mail nennt die Sprache der Anfrage nicht (#172).
- Spamschutz: verstecktes Honigtopf-Feld, Mindest-Ausfüllzeit (wo das Formular einen Zeitstempel mitschickt), Größenlimit, Drosselung. Vorerst ohne Turnstile (Entscheidung des Inhabers, 14.12.2026); kommt Spam an, folgt Turnstile als eigenes Issue.
- Versand über die `send_email`-Bindung, die nur im Konto verifizierte Adressen erreicht; Empfänger und Absender stehen als Worker-Secrets je Umgebung bereit, nicht im Repo; `Reply-To` ist die anfragende Person. Mails an verifizierte Adressen sind in jedem Tarif kostenlos ([Cloudflare-Doku](https://developers.cloudflare.com/email-service/platform/pricing/)).
- Ohne JavaScript: normaler POST, danach Erfolgs- oder Fehlerseite. Mit JavaScript: Bestätigung direkt im Formular.
- Scheitert der Versand, zeigt die Seite einen `mailto:`-Link; der Fehler steht in den Workers Logs.
- Eine automatische Eingangsbestätigung an die anfragende Person ist im kostenlosen Tarif nicht möglich und bewusst weggelassen.

**CMS (`/admin/`, Anmeldung über `/oauth/*`), nur auf Seiten mit CMS**

Ein CMS bekommt eine Seite nur, wenn dort jemand regelmäßig Inhalte pflegt: Julia ja, das Ensemble, der Hof und eine Lebenslauf-Seite nicht (ADR 0008).

- Sveltia CMS mit GitHub als Speicher. Je Seite eine GitHub-OAuth-App mit Rückruf auf die eigene Domain; das Secret liegt als Worker-Secret.
- Redakteure brauchen ein kostenloses GitHub-Konto (mit Passkey) und Schreibrecht nur auf das Repo ihrer Seite. GitHub selbst sehen sie danach nur beim Anmelden. Sveltia läuft auch am Handy.
- Wer kein GitHub-Konto will, bekommt für diese Seite Pages CMS mit Einladung per E-Mail. Das wird je Seite entschieden, auch wegen des Datenschutzes beim gehosteten Dienst.
- Hochgeladene Bilder landen in `src/assets/` und werden beim Build optimiert. Die CI weist Bilder über 5 MB und WAV-Dateien mit verständlicher Meldung zurück.
- Ein einseitiges Redaktionshandbuch auf Deutsch erklärt Anmelden, Text ändern, Termin anlegen, Bild austauschen und was nach dem Speichern passiert.

**Datenschutz und Recht**

- Keine Cookies und keine Besuchsstatistik: Schriften von der eigenen Domain, YouTube erst nach Klick über youtube-nocookie.com.
- Die Datenschutzerklärung nennt Cloudflare (Hosting, E-Mail-Weiterleitung), das Formular mit Zweck und Speicherdauer sowie YouTube und das Profil bei Instagram.
- Impressum nach § 5 Digitale-Dienste-Gesetz; fürs Ensemble mit ladungsfähiger Anschrift der verantwortlichen Person.
- Impressum und Datenschutzerklärung vor dem Go-live mit einem Generator für deutsches Recht erstellen oder anwaltlich prüfen lassen.
- Bildrechte und Nennungen schriftlich bestätigen lassen. Für die Fotos von michaelsetz.com und die Ballfotos des Musikvereins Gomaringen ist das erledigt.

## Redaktion

Texte schreiben und veröffentlichen die Künstler:innen bzw. Inhaber selbst, meist mit KI-Hilfe. Die Entwicklung baut und pflegt nur die Seite; keine Seite braucht die andere für ihre tägliche Arbeit (ADR 0006).

|  | Autor:innen | Entwicklung |
| --- | --- | --- |
| Verantwortet | alle Inhalte: Texte, Termine, Bilder, Blog, Instagram, Mails | Code, Designsystem, UI-Texte wie Knöpfe und Fehlermeldungen |
| Werkzeuge | ein KI-Werkzeug ihrer Wahl, das eigene Stilprofil; Sveltia CMS nur auf Seiten mit CMS | Claude Code, GitHub, Cloudflare |
| Veröffentlicht über | Seiten mit CMS (Julia): CMS, reine Inhaltsänderungen gehen nach den Prüfungen automatisch live. Seiten ohne CMS (Ensemble, Hof): Texte an die Entwicklung, die sie wörtlich per PR einträgt | Release-PR `dev` → `main` |

- **Stilprofil:** Je Seite ein privates Repo `homegrown-web/<seite>-editorial` mit `voice.md` und dem Ordner `examples/`. Schlichtes Markdown, mit jedem KI-Werkzeug nutzbar. Der Ausgangspunkt `docs/templates/voice.md` nennt Tonfall, Zielgruppen, Begriffe, feste Fakten, verbotene KI-Floskeln und Formate für Website, Instagram und Mail.
- Ein Repo je Seite, damit Autor:innen nur ihr eigenes Profil sehen. Private Repos ohne CI kosten nichts.
- Autor:innen bearbeiten ihr Profil im GitHub-Editor im Browser oder legen es in Claude in ein eigenes Projekt.
- Keine personenbezogenen Daten in Stilprofilen: keine Empfängerlisten, Kontakte oder Honorare.
- Ohne CMS (ADR 0008) schicken die Autor:innen ihre Texte; die Entwicklung trägt sie wörtlich per PR ein und ändert nichts daran. Das lohnt sich, wo Texte selten wechseln.
- Automatische Veröffentlichung (`AUTO_PROMOTE_CONTENT=true`) gibt es nur auf Seiten mit CMS und wird je Seite eingeschaltet, sobald die Prüfungen stabil laufen. Schlägt eine Prüfung fehl, geht die Meldung an die Entwicklung, nicht an die Autorin.
- Claude Code ändert keine Texte, die Autor:innen bestätigt haben; Änderungen schlägt es im Issue oder PR vor. Erlaubt, jeweils als Entwurf markiert (`draft: true`), bis Autor:innen bestätigen: Texte aus dem per `/design-build` oder `/handoff` übergebenen Entwurf des Issues, wörtlich übernommen, und neue Textvorschläge während der Entwicklung; Platzhalter tragen `[PLACEHOLDER]` und blockieren den Produktions-Build.
- Ein Blog ist als optionale Sammlung je Sprache vorgesehen.
- Zurückgestellt: Prompt- und Skill-Bibliotheken, Newsletter-Dienst, automatisches Posten auf Instagram.

## Entwicklung mit Claude Code

Gebaut wird mit Claude Code nach Matt Pococks schlanker Skill-Kette ([mattpocock/skills](https://github.com/mattpocock/skills/)), mit vier Rollen. Durchgesetzt wird der Ablauf über Hooks, Rechte und CI-Prüfungen, nicht über Prompts.

**Rollen**

| Rolle | Form | Modell | Darf | Liefert |
| --- | --- | --- | --- | --- |
| PO | Skill `/po`, Hauptsitzung | Opus 5.5 | lesen; Issue nach Bestätigung | Issue mit Akzeptanzkriterien, Sprachen, Label `needs-design` oder nicht |
| Architect | Skill `/architect`, Hauptsitzung im Planungsmodus | Opus 5.5 | lesen; ADR nach Freigabe | Plan mit Test-Stellen („Seams for the tester“) |
| Tester | Subagent, sieht nur Issue und Seam-Liste | Sonnet 5.5 | nur Testdateien schreiben (Hook) | Tests, die aus dem richtigen Grund rot sind; danach Testsperre |
| Umsetzung | Hauptsitzung | Sonnet 5.5 | Code; Tests gesperrt; `/flag-test` bei strittigem Test | grüne Tests in kleinen Commits |
| Reviewer | Subagent, bekommt nur Issue-Nummer und Branch | Opus 5.5 | nur lesen | Befunde BLOCKING oder NIT, auch zu Design, Barrierefreiheit und Sprachen |
| Explore | Subagent | Haiku 5.5 | nur lesen | günstige Codesuche |

Nur Tester und Reviewer laufen als eigene Agenten, weil ihre Unabhängigkeit den Nutzen bringt. PO und Architect arbeiten in der Hauptsitzung, damit ihre Überlegungen für die Umsetzung erhalten bleiben (ADR 0002).

**Ablauf je Änderung**

Die Art der Änderung wählt den Weg (ADR 0010): `/feature` für neues Verhalten (Ablauf unten), `/small` für kleine Änderungen und Fehler (ein kurzes Issue, Tester nur bei benannten Prüfstellen), `/chore` für alles, was Besucher nicht sehen (kein Issue außer bei Guardrail-Dateien). Für einen fertigen Entwurf aus Claude Design gibt es `/design-build` (ADR 0011): ein Kurzplan zur Freigabe, dann Code, Screenshot-Vergleich, Review und ein einziger PR, der auch Bilder und Entscheidungen des Entwurfs festhält. Der Reviewer läuft auf jedem Weg. `/feature` läuft ohne Zwischenfreigaben bis zum PR und hält nur an, wenn du entscheiden musst; deine Freigabe ist der PR. Für komplexe Features gibt es `/feature-guided`: derselbe Ablauf, aber mit Interview, und du gibst Issue und Plan frei, bevor gebaut wird. Ablauf für `/feature`:

1. Claude schreibt nach `/po` ein Issue mit Akzeptanzkriterien und seinen Annahmen, ohne Interview.
2. Nur bei `needs-design` (neue Seite, neuer Abschnitt, neuer Baustein, neues Layout oder Token): Entwurf in Claude Design (in der Claude-App, auch mobil) auf Grundlage des Designsystems der Seite, Export „Hand off to Claude Code“, `/handoff` legt das Paket unter `design/<seite>/<issue>-<slug>/` mit `HANDOFF.md` ab. Kleine Anpassungen überspringen diesen Schritt; ein Screenshot im Issue reicht.
3. Claude plant nach `/architect` und stellt den Plan als Kommentar ins Issue. Einzeln aufgerufen plant `/architect` im Planungsmodus, und du gibst den Plan frei.
4. Der Tester schreibt Tests, die fehlschlagen; danach sperrt ein Hook die Testdateien.
5. Die Hauptsitzung setzt um, bis `pnpm verify` grün ist; ein Stop-Hook verhindert ein vorzeitiges „fertig“.
6. Der Reviewer prüft in frischem Kontext; offene BLOCKING-Befunde halten den PR auf.
7. `/ship` öffnet den PR nach `dev`; nach `ci-ok` folgt der Squash-Merge.
8. `/release` öffnet den PR `dev` → `main`; dein Merge ist die Abnahme der Dev-Site.

Das Repo ist die Quelle des Designsystems. Claude Design arbeitet mit einer Kopie davon, dem Design-System-Artefakt der Seite (für das Ensemble seit #145). Erneuert wird es aus dem Code, und zwar erst direkt bevor ein neuer Entwurf beginnt, falls sich Tokens oder gemeinsame Bausteine seitdem geändert haben, von Hand nach `docs/reference.md`. Ein eigener Generator dafür wurde erwogen und verworfen (#146). Auf der Arbeitsfläche in Claude Design liegt die Seite „Aktuell“, vor jedem Entwurf aus dem Code nachgebaut, und je Feature eine Seite, die nach dem Merge des `/design-build`-PRs oder nach `/handoff` gelöscht wird; ein Archiv gibt es dort nicht. Code aus Entwürfen wird nie kopiert, sondern auf vorhandene Tokens und Bausteine abgebildet. Abnahmen durch Autor:innen laufen über einen Share-Link in Claude Design.

**Tests nur für neuen Code**

- Kein Ziel für die Gesamtabdeckung. Gemessen wird, was ein PR ändert: mindestens 80 % der geänderten Zeilen im Worker.
- Property-Tests mit fast-check für Schemas und Kalender, Vertragstests für Worker-Routen in der echten Workers-Laufzeit, Playwright und axe für alle Seiten. Snapshots nur für die erzeugte CMS-Konfiguration, wo es eine gibt.
- Gegen abgeschwächte Tests ([Kent Beck](https://newsletter.kentbeck.com/p/genie-wants-to-leap)) helfen Rollentrennung, Testsperre und ein Review, das abgeschwächte Assertions blockiert.

**Belege zur Agentenstruktur**

Rollen-Teams aus vielen Agenten schlagen einen einzelnen Agenten beim Programmieren selten. Messbar hilft Trennung an zwei Stellen: unabhängig entworfene Tests und ein Review in frischem Kontext.

| Befund | Quelle | Folge |
| --- | --- | --- |
| Multi-Agenten-Systeme bringen oft kaum Gewinn; Fehler entstehen bei Spezifikation, Abstimmung und Prüfung | [MAST, NeurIPS 2025](https://neurips.cc/virtual/2025/loc/san-diego/poster/121528) | wenige Übergaben |
| 133 LeetCode-Aufgaben: Einzelagent 98,50 %, Vier-Rollen-System 97,74 % | [Yu et al. 2025](https://liang-y-yu.github.io/publication/2025-10-01-paper-title-number-10) | keine simulierten Teams |
| Code-Review: Einzelagenten gleich gut oder besser, bei 10- bis 30-fach weniger Tokens | [Li, Dam, Ahmed 2026](https://arxiv.org/pdf/2611.23283) | ein Reviewer |
| Review in frischer Sitzung fand mehr Fehler (F1 28,6 %) als in derselben (27,1 %) oder als ein Subagent mit Verlauf (23,8 %) | [Cross-Context Review 2026](https://arxiv.org/abs/2603.12123) | Reviewer bekommt nur Issue und Branch |
| Schreibgeschützte Tests verhindern Manipulation; eine Option „an Menschen melden“ senkte das Schummeln von 54 % auf 9 % | [ImpossibleBench, ICLR 2026](https://arxiv.org/html/2510.20270v1) | Testsperre und `/flag-test` |
| Ein unabhängiger Testdesigner steigerte die Erfolgsquote | [AgentCoder](https://arxiv.org/abs/2312.13010) | eigener Tester-Agent |
| Überladene Kontextdateien senkten die Erfolgsquote und erhöhten die Kosten um über 20 % | [Evaluating AGENTS.md 2026](https://arxiv.org/html/2602.11988v1) | `CLAUDE.md` nur mit Regeln |

Die Studien nutzen andere Modelle und meist Benchmark-Aufgaben; sie zeigen Richtungen, keine Garantien.

**Bewusst weggelassen:** BMAD, Spec Kit und Kiro als Prozess, autonome Agentenschleifen, KI-Review in der CI, Merge Queue, Vorschau je PR, Gesamtabdeckung als Ziel.

**Architekturentscheidungen im Repo**

| ADR | Inhalt |
| --- | --- |
| 0001 | Branches `dev` und `main`, geschützte Dev-Site |
| 0002 | Agentenstruktur |
| 0003 | MIT mit REUSE, privater Start; Core als Git-Abhängigkeit (ersetzt durch 0012) |
| 0004 | gemeinsame Technik für kleine Webseiten allgemein |
| 0005 | englische Namen, Mehrsprachigkeit, Barrierefreiheit |
| 0006 | Autor:innen schreiben, Entwicklung baut |
| 0012 | Vorlage mit Updates statt Core-Paket |

Das Paket `Salonensemble-Dev-Setup.zip` enthält `CLAUDE.md` (nur Regeln), `docs/reference.md` (Fakten), `.claude/` mit Agents, Skills und Hooks, `.github/` mit Workflows, `docs/adr/`, `docs/einrichtung.md`, Vorlagen, `REUSE.toml` und `LICENSES/`.

## Sicherheit, Lizenzen und Normen

Die Architektur ist robust: kein Server, keine Datenbank, kein Login für Besucher, keine gespeicherten Anfragen. Die Risiken liegen bei den Zugängen und in der Lieferkette der Pakete. Rechtlich bindend sind DSGVO, TDDDG und DDG; BSI- und ISO-Standards dienen als Prüfliste.

**Warum die Architektur robust ist**

- Kleine Angriffsfläche: statische Dateien plus zwei kurze Worker-Routen.
- Verfügbarkeit: Cloudflare liefert aus dem eigenen Netz aus und wehrt DDoS ab. Selbst bei erreichtem Worker-Tageslimit bleibt die Seite erreichbar; nur Formular und, wo vorhanden, CMS-Anmeldung fielen aus.
- Wiederherstellung: Jede Version liegt in Git und als Worker-Version; der Rücksprung ist ein Befehl.
- Datensparsamkeit: Anfragen existieren nur als E-Mail.
- Anbieterwechsel möglich: Der Build ist ein Ordner statischer Dateien; neu zu bauen wären nur die zwei Worker-Routen.

**Risiken und Gegenmaßnahmen**

| Risiko | Gegenmaßnahme |
| --- | --- |
| Übernahme eines Kontos (GitHub, Cloudflare, Registrar) | Passkeys für alle Admins, je Konto zwei Inhaber, Transfersperre, API-Tokens mit minimalen Rechten und Ablaufdatum |
| Manipulierte Pakete in der Lieferkette | Lockfile, neue Versionen erst nach drei Tagen (Renovate und pnpm `minimumReleaseAge`), Installationsskripte nur per Freigabeliste, Actions auf Commit-Hash, minimale `permissions`, actionlint und zizmor |
| Manipulierte Version der Vorlage | Änderungen nur per PR mit grüner CI, Tags lassen sich nicht verschieben oder löschen; Updates nur als PR, den ein Mensch prüft; die Vorlage führt beim Erzeugen und Aktualisieren keinen eigenen Code aus |
| Secrets im öffentlichen Repo | nie Secrets im Repo; gitleaks prüft die ganze Historie, bevor ein Repo öffentlich wird; danach Secret Scanning mit Push Protection |
| Schadcode über CMS-Inhalte | Astro maskiert Ausgaben, kein rohes HTML in Markdown, strenge Content-Security-Policy |
| Missbrauch des Formulars | Honigtopf, Mindest-Ausfüllzeit, Größenlimit, Drosselung, nur verifizierte Empfänger, Eingaben nur im Mailtext, Dev-Site sendet nur an den Betreuer |
| CMS-Anmeldung | OAuth mit `state`-Prüfung, Secret nur als Worker-Secret, Rückruf nur auf die eigene Domain, Rechte nur auf das eigene Repo |
| DNS- und Mailfälschung | DNSSEC, CAA, SPF, DKIM, DMARC |
| Transportverschlüsselung | nur HTTPS, HSTS, mindestens TLS 1.2 |
| Verlust des GitHub-Repos | wöchentliche Spiegelung an einen zweiten Ort |
| Meldung von Lücken | `/.well-known/security.txt` |

**Lizenzen**

- Code steht unter MIT. Inhalte, Fotos, Audio und Design sind als `LicenseRef-AllRightsReserved` markiert.
- Jede Datei ist über `REUSE.toml` erfasst; Quelldateien, die in andere Repos kopiert werden, sollen zusätzlich SPDX-Header tragen (Phase 5). Die CI prüft mit `reuse lint`.
- Abhängigkeiten werden gegen eine Positivliste geprüft (MIT, ISC, BSD, Apache-2.0 und ähnliche); Ausnahmen nur mit Begründung.
- Vorlagen und Muster aus fremden Projekten wie dem KERN UX-Standard werden als Idee übernommen, Code nur nach Lizenzprüfung.

**Rechtlich bindend**

- **DSGVO Art. 32:** Maßnahmen nach Stand der Technik, Auftragsverarbeitung mit Cloudflare, ein kurzes Verzeichnis der Verarbeitungen.
- **TDDDG § 19 Abs. 4:** Wer digitale Dienste geschäftsmäßig anbietet, muss sie nach Stand der Technik sichern ([Gesetzestext](https://ra.de/g/ttdsg-19)). Eine Seite für Auftrittsanfragen fällt darunter.
- **DDG § 5:** Impressum.
- **Cyber Resilience Act:** gilt nicht für nichtkommerzielle Open-Source-Software ([EU-Kommission](https://digital-strategy.ec.europa.eu/en/policies/cra-open-source)). Bei bezahlter Arbeit für Dritte neu prüfen.

**Normen als Prüfliste**

| Norm | Nutzen |
| --- | --- |
| BSI-CS 125 „Absicherung von Telemediendiensten“ | kürzeste Prüfliste zu § 19 Abs. 4 TDDDG |
| BSI TR-02102-2 | TLS-Vorgaben; Cloudflare-Einstellungen dagegen prüfen |
| BSI IT-Grundschutz (CON.10, APP.3.1, CON.8, OPS.2.2) | Checklisten für Webanwendung, Entwicklung und Cloud |
| BSI C5, ISO/IEC 27001, 27017, 27018, 27701 | betreffen Cloud-Anbieter; Cloudflare ist zertifiziert bzw. testiert |
| OWASP ASVS, Stufe 1 | praktischste Prüfliste für Worker, Formular und Login |
| WCAG 2.2 AA (BITV 2.0) | Ziel für Barrierefreiheit, siehe oben |

Ein ISMS oder eine Zertifizierung ist für diese Größe unverhältnismäßig.

## Julia Werner

Julias Seite bekommt ein eigenes Design. Ihr Repo wird aus der Vorlage erzeugt; Kalender, Repertoire und CMS entstehen dort. Gebaut wird sie, sobald die Vorlage steht; auf den Go-live des Ensembles muss sie nicht warten.

**Vorgehen**

Julias Design entsteht neu; die Wix-Seite liefert nur Inhalte, nicht die Gestaltung.

1. Claude Code liest die heutige Wix-Seite mit einem echten Browser aus: Texte, Termine, Bildliste, Screenshots bei 390 und 1280 px als Bestandsaufnahme. Bilder in Originalauflösung kommen aus Julias Wix-Medien oder von ihr selbst.
2. Briefing mit Julia: Ziele, Publikum (Veranstalter, Presse, Konzertpublikum), was bleibt, was stört, Vorbilder. Fest vorgegeben sind WCAG 2.2 AA, Nutzbarkeit ohne JavaScript, 390 und 1280 px.
3. In Claude Design entstehen aus Briefing, Inhalten und Fotos zwei bis drei Richtungen; Julia wählt per Share-Link eine aus, die dann ausgearbeitet wird.
4. Erst aus der gewählten Richtung entsteht ihr Designsystem (Tokens, Schriften, Bausteine) als Design-System-Artefakt.
5. Danach der normale Ablauf ab `/design-build` oder `/handoff`.

**Kalender**

- Heute: 7 kommende und 20 vergangene Termine auf einer Seite ([Kalender](https://www.julia-werner.com/calendar)).
- Ein Termin ist eine Datei in der Sammlung `events`. Pflicht sind nur Datum und Werk; das Feld „Art“ unterscheidet Konzert, Oper und Hinweis.
- Beim Build teilt die Seite in kommende und vergangene Termine; das Archiv gliedert nach Jahren. Die CI baut jede Nacht neu, damit Konzerte am Tag danach ins Archiv rutschen.
- Dazu ohne Mehraufwand: iCal-Feed, `MusicEvent`-Daten für Suchmaschinen, auf Wunsch „Nächste Termine“ auf der Startseite. Termine lassen sich vom Handy aus anlegen.

**Bilder**

- Heute rund 25 Bühnenfotos ([Galerie](https://www.julia-werner.com/gallery)).
- Alben je Produktion oder Anlass; Alt-Text und Bildrechte sind Pflichtfelder, denn Bühnenfotos gehören meist Fotograf:innen oder Häusern.
- Ein Häkchen am Foto übernimmt es ins Portfolio-PDF (siehe unten). Die Galerie entsteht deshalb zuerst.
- Sveltia verkleinert Bilder beim Hochladen auf höchstens 2400 px und wandelt sie in WebP. Astro erzeugt beim Build die nötigen Größen; die CI speichert sie zwischen.
- Wächst das Repo über etwa 1 GB, ziehen die Bilddateien in Cloudflare R2 um (bis 10 GB kostenlos, [R2-Preise](https://developers.cloudflare.com/r2/pricing/)).

**Videos**

Videos kommen nie ins Git-Repo. Ein Video-Eintrag hat Titel, Produktion, Datum und eine Quelle; die Seite zeigt jede Quelle gleich: Vorschaubild, Start erst nach Klick.

| Quelle | Wofür | Kosten | Nachteil |
| --- | --- | --- | --- |
| YouTube oder Vimeo | längere Mitschnitte | 0 | fremdes Branding im Player |
| Datei in Cloudflare R2 | kurze Ausschnitte, Trailer | 0 bis 10 GB | keine Anpassung an langsame Verbindungen; vorher komprimieren |
| Cloudflare Stream | viele oder lange Videos ohne YouTube | 5 USD je 1.000 gespeicherte, 1 USD je 1.000 abgespielte Minuten ([Preise](https://developers.cloudflare.com/stream/pricing)) | laufende Kosten |

Längere Mitschnitte über YouTube, kurze Ausschnitte aus R2. Vor jeder Veröffentlichung klären, ob Häuser, Orchester und Mitwirkende zustimmen.

**Portfolio als PDF für Agenturen**

- Ein Download auf der Homepage: 2 bis 4 Seiten A4 mit Vita, Repertoire, nächsten Terminen, Pressestimmen, ausgewählten Fotos und Kontakt, in Julias Farben und Schriften.
- Quelle sind dieselben Inhalte wie für die Homepage, nichts wird doppelt gepflegt. Eine eigene Druckseite legt sie für A4 an; Playwright erzeugt daraus beim Build das PDF, ohne neue Abhängigkeit. Die Build- und Deploy-Jobs brauchen dafür einen Browser; ob der vorinstallierte Chrome der GitHub-Runner reicht, klärt Phase 6. So stimmt es nach jeder Änderung im CMS und nach dem nächtlichen Neubau.
- Ziel: höchstens 5 MB, damit es in eine E-Mail passt; die CI prüft das. Die Druckseite bindet die Fotos als JPEG in Druckgröße ein, denn WebP und AVIF speichert der Browser im PDF verlustfrei und damit viel größer. Text bleibt markierbar, Überschriften und Alt-Texte sind für Screenreader ausgezeichnet, Schriften eingebettet.
- Probelauf mit der Ensemble-Seite (31.12.2026): 4 Sekunden, ausgezeichnetes PDF mit eingebetteten Schriften; 7,6 MB mit den Webformaten, 3,4 MB mit JPEG in denselben Pixelmaßen.
- In das Portfolio kommen nur Fotos, die Agenturen weitergeben dürfen; der Bildnachweis steht am Bild.

**Pressebereich für Agenturen und Zeitungen**

- Eigene, öffentliche Seite mit hochauflösenden Fotos zum Download, Vita in Kurz- und Langfassung, Repertoireliste als PDF, Pressestimmen und Kontakt.
- Die Originale liegen in einem öffentlichen R2-Bucket unter einer Subdomain wie `medien.julia-werner.com` und kommen ohne Worker direkt von dort ([R2-Limits](https://developers.cloudflare.com/r2/platform/limits)). Die Dateien tragen beim Hochladen sprechende Namen wie `Julia-Werner_Carmen_Foto-Name.jpg`.
- Ein Presse-Eintrag im CMS enthält Pfad der Originaldatei, Titel, Produktion, Fotograf:in, Bildnachweis, Nutzungsbedingungen, Pixelmaße und Dateigröße. Die Vorschau erzeugt Astro beim Build aus dem Original.
- Julia lädt Originale per Drag & Drop im Cloudflare-Dashboard hoch und legt danach den Eintrag im CMS an.
- Empfehlung: JPEG in sRGB, mindestens 3000 px an der langen Kante, dazu je eine Webfassung. Nutzungsbedingungen an jedem Bild, vorher mit den Fotograf:innen geklärt.

## Weitere Seiten

Die Vorlage eignet sich für jede kleine, überwiegend statische Seite, etwa einen Hof, der Speise-Rapsöl presst und verkauft (ADR 0004). Neue Technik braucht so eine Seite kaum, wohl aber klare Absprachen.

- **Module:** Produkte, Öffnungszeiten und Anfahrt mit `LocalBusiness`- und `Product`-Daten entstehen mit der ersten Seite, die sie braucht; alles andere wie bei den Künstlerseiten.
- **Kein Shop:** Verkauft wird über eine Bestellanfrage per Formular oder einen externen Zahlungslink bzw. Shop-Dienst. Pflichten beim Online-Verkauf von Lebensmitteln (Pflichtangaben, Widerruf, Verpackungsregister) bleiben beim Inhaber und dem Shop-Dienst und werden im Einzelfall geprüft.
- **Redaktion:** zunächst statisch ohne CMS (ADR 0008). Erst wenn der Inhaber regelmäßig pflegt: Sveltia mit GitHub-Konto oder Pages CMS mit E-Mail-Einladung, je nachdem, was er annimmt.
- **Pflege:** Seiten für Dritte gehen nur mit schriftlicher Pflegevereinbarung online: wer aktualisiert, wie schnell, zu welchen Kosten, wie lange.
- **Ausstiegsweg:** Domain und Cloudflare-Konto laufen auf den Inhaber; ein Übergabedokument und ein Inhaltsexport liegen bereit.
- Wer online verkaufen will oder die Seite ohne Betreuer weiterführen muss, ist mit einem Baukasten oft besser bedient. Das wird vor dem Start offen besprochen.

Eine neue Seite entsteht aus der Vorlage: `copier copy` fragt die Angaben zur Seite ab, danach `site.config.ts` und Tokens füllen, Cloudflare-Konto und, nur mit CMS, die OAuth-App anlegen, Secrets im GitHub-Environment setzen, Domain verbinden. Die Anleitung dazu gehört zur Vorlage und bekommt Updates; abgehakt wird in Issues, die der Skill `/setup` im neuen Repo anlegt.

## Vorgehen in Phasen

Das Salonensemble geht live, ohne dass sich an seinem Code etwas für andere Seiten ändert. Unabhängig davon entstehen die Vorlage und daraus Julia Werners Seite; das Ensemble schließt sich der Vorlage erst nach seinem Go-live an. Jede Phase endet mit einer prüfbaren Abnahme; die Beschriftungen an den Pfeilen nennen die Schwellen, ohne die die nächste Phase nicht beginnt.

**Go-live des Ensembles und Julias Seite laufen unabhängig voneinander**

```mermaid
flowchart LR
  subgraph salon["Salonensemble"]
    direction LR
    p0["Phase 0<br/><b>Klären</b>"] --> p1["Phase 1<br/><b>Fundament</b>"] --> p2["Phase 2<br/><b>Umsetzen</b>"] --> p3["Phase 3<br/><b>Qualität</b>"]
    p3 -- "Freigabe durch das Ensemble" --> p4["Phase 4<br/><b>Go-live</b>"]
  end
  p2 --> p5["Phase 5<br/><b>Vorlage</b>"]
  p5 -- "erste Version als Tag" --> p6["Phase 6<br/><b>Zweite Seite</b><br/>Julia Werner"]
  p4 -- "4–6 Wochen stabil live" --> p7["Phase 7<br/><b>Ensemble anschließen</b>"]
  p6 -- "Vorlage an Julias Seite erprobt" --> p7
```

0. **Klären, sichern, einrichten**
   - Registrar, Inhaber und Ablaufdatum beider Domains feststellen, alle DNS-Einträge sichern.
   - WordPress.com einmalig sichern (Export, Medien inklusive WAV, URL-Liste).
   - Namen der GitHub-Organisation festlegen, Organisation und Cloudflare-Konto mit Passkeys anlegen, Salonensemble-Repo privat (Stufe A) nach `docs/einrichtung.md`, Redaktions-Repo mit Stilprofil, falls die Autor:innen es nutzen.
   - Offene Inhalte an das Ensemble geben.
   - Abnahme: Originaldateien gesichert, Zugänge funktionieren, jeder offene Punkt hat eine verantwortliche Person.
1. **Fundament** (privat, ohne Deployments)
   - pnpm-Workspace mit `site`, Astro 7, Worker-Gerüst, Tokens als CSS-Variablen, Schriften lokal, `pnpm verify`.
   - CI mit `ci-ok` und `compliance`, Renovate, Agenten, Skills und Hooks aus dem Dev-Setup.
   - Abnahme: Ein Feature-PR durchläuft den vollständigen Ablauf mit Claude Code und besteht `ci-ok`; `pnpm preview` zeigt die leere Seite.
2. **Salonensemble umsetzen** (privat)
   - Den Entwurf in eigene Astro-Komponenten überführen, alle Inhalte als Content Collections, Texte als Entwurf markiert.
   - Anfrage-Endpunkt mit Mailversand, Weiterleitungen.
   - Abnahme: Die Seite entspricht dem Entwurf bei 390 und 1280 px; `test:a11y` und Kontrasttest sind grün.
3. **Stufe B, Qualität, Sicherheit und Recht**
   - Repo öffentlich nach grünem gitleaks-Lauf; Rulesets, Environments, CodeQL, Secret Scanning; Dev-Site hinter Access, Deployments an.
   - Eine Textänderung aus dem Ensemble kommt als PR und erscheint auf der Dev-Site; kein CMS (ADR 0008).
   - Mobil LCP unter 2,5 s und weniger als 30 KB JavaScript; Durchgänge mit Tastatur und Screenreader.
   - Sicherheits-Header, CSP, TLS-Mindestversion, `security.txt`; Prüfung gegen OWASP ASVS Stufe 1 und BSI-CS 125; Rich-Results-Test; Impressum und Datenschutz final; Texte vom Ensemble bestätigt.
   - Abnahme: Ein Release-PR nach `main` deployt die Produktion unter workers.dev mit grünem Rauchtest; das Ensemble gibt frei.
4. **Go-live Salonensemble**
   - DNS-Schritte 1 bis 5, wöchentlicher Live-Check aktiv, Testanfrage.
   - Nach vier bis sechs Wochen: Domain-Transfer, dann WordPress.com kündigen.
   - Abnahme: Die Domain zeigt die neue Seite, alte URLs leiten um, Anfragen kommen an, die Search Console meldet keine Fehler.
5. **Vorlage** (unabhängig vom Go-live des Ensembles)
   - Repo `homegrown-web/site-template` öffentlich anlegen, Rulesets nach `docs/einrichtung.md`.
   - Dateien der Vorlage und Startpunkte aus dem Ensemble-Repo herauslösen, Seitennamen durch Fragen ersetzen, allgemeine Regeln von den Angaben zur Seite trennen. Am Code der Ensemble-Seite ändert sich dabei nichts.
   - Eigener CI-Workflow für das Vorlagen-Repo: `ci-ok` ohne die Prüfung `release-source` (es gibt kein `dev`), Testsperre für PRs nach `main`.
   - Reihenfolge der PRs im Vorlagen-Repo: 1. Grundgerüst mit eigener CI (`ci-ok`); 2. Claude-Setup und Testsperre; 3. gemeinsame Helfer, Aufbau der Seiten Impressum und Datenschutz samt Prüfung der Anbieterangaben; 4. CI, Deployment und Renovate für die Seiten, Anleitung zur Einrichtung und Skill `/setup`. So geht keine neue Seite ohne die Prüfung ihres Impressums online.
   - Anbieterangaben (`PROVIDER_…`) stehen in der Vorlage nur als Namen, die Werte liegen nur im Environment `production` der Seite. Die USt-IdNr. oder W-IdNr. ist optional, jede Seite legt fest, ob sie eine hat. Copier fragt nie nach Anbieterangaben (Name, Anschrift, USt-IdNr. oder W-IdNr.), denn die Antworten stehen im öffentlichen Repo.
   - Skill `/setup` für ein neues Repo: legt einmalig die Labels und drei Issues mit Checklisten an (GitHub und Cloudflare; Impressum und Datenschutz; Go-live).
   - Update-Weg erproben: Renovate-App oder `copier update` von Hand. Dazu eine eigene Renovate-Regel, sonst landen Updates der Vorlage im wöchentlichen Sammel-PR.
   - SPDX-Header in den gemeinsamen Helfern und Skripten ergänzen.
   - Abnahme: Ein frisch erzeugtes Repo besteht `ci-ok`, eine Änderung der Vorlage kommt dort als PR an, `/setup` legt die drei Issues an, und ein Produktions-Build ohne Anbieterangaben bricht ab.
6. **Julia Werner**
   - Repo aus der Vorlage erzeugen, dann Vorgehen wie im Abschnitt Julia Werner: Wix-Seite auslesen, Briefing, Richtungen in Claude Design, Auswahl und Abnahme durch Julia, ihr Designsystem, Umsetzung, Galerie, Portfolio-PDF, Pressebereich, nächtlicher Neubau, Domain-Umzug nach dem Muster aus Phase 4.
   - CMS (ADR 0008): Sveltia für Termine, Repertoire, Galerie und Texte, Anmeldung über OAuth, Team `redaktion`, Inhaltswächter und automatische Veröffentlichung; Redaktionshandbuch und 30 Minuten Einweisung.
   - Abnahme: wie Phase 2 bis 4; zusätzlich erscheinen Termine im Rich-Results-Test als `MusicEvent`, Julia legt einen Termin vom Handy aus an, und eine Änderung im CMS steht nach dem Build auch im Portfolio-PDF, das höchstens 5 MB groß ist.
7. **Ensemble anschließen**
   - Vier bis sechs Wochen nach dem Go-live, wenn die Vorlage an Julias Seite erprobt ist.
   - Dateien der Vorlage übernehmen.
   - Abnahme: Die Seite baut ohne sichtbaren Unterschied (Screenshot-Vergleich), und ein Update der Vorlage kommt als PR an.

## Betrieb und Wartung

Der laufende Aufwand besteht aus dem Durchsehen von Update-PRs und einer jährlichen Prüfung. Alles andere läuft automatisch oder fällt auf, bevor es Anfragen kostet.

- **Updates:** Renovate bündelt wöchentlich und zielt auf `dev`. Patch- und Minor-Updates werden bei grüner CI automatisch gemergt, Major-Versionen (etwa Astro 8) von Hand. In die Produktion gehen sie mit dem nächsten Release.
- **Vorlagen-Updates:** Änderung in der Vorlage, neuer Tag; Renovate öffnet in jeder angeschlossenen Seite einen eigenen PR, den ein Mensch prüft. Geht das mit der Renovate-App nicht, läuft `copier update` von Hand.
- **Überwachung:** wöchentlicher Live-Check; einmal im Monat eine echte Testanfrage mit „\[Test\]“ im Betreff, die ein Filter im Postfach einsortiert.
- **Fehler:** Workers Logs für den Formular-Endpunkt, ohne Invocation Logs, denn die speichern Request-Header samt IP-Adresse. Wir zählen keine Besuche; Cloudflare speichert Aufrufe aber selbst, mit IP-Adresse und im Dashboard einsehbar (#231).
- **Sicherung:** Git sichert alle Inhalte; das Repo wird wöchentlich gespiegelt. Originalfotos und Audio-Master liegen zusätzlich bei den Inhabern.
- **Dokumentation je Repo:** README, `docs/adr/`, `docs/runbook.md` für Domain, DNS, Mail, Rücksprung und eine Liste der Zugänge ohne Passwörter, auf Seiten mit CMS dazu das Redaktionshandbuch.
- **Jährlich:** Admin-Zugänge durchsehen, Domain-Verlängerung und Zahlungsmittel prüfen, Rechtstexte und Preise aktualisieren.

## Kosten

Im Regelbetrieb kosten beide Seiten zusammen rund 21 USD im Jahr, nur für die Domains. Die Abos bei WordPress.com und Wix entfallen.

| Posten | Kosten pro Jahr |
| --- | --- |
| Domain schwaebisches-salonensemble.com | ca. 10,46 USD |
| Domain julia-werner.com | ca. 10,46 USD |
| Cloudflare Workers, Email Routing | 0 |
| Cloudflare Access für die Dev-Sites, bis 50 Nutzer | 0 |
| Cloudflare R2 für Pressefotos, Videodateien und später Bilder, bis 10 GB | 0 |
| GitHub Free: Repos erst privat im Actions-Budget von 12 USD im Monat, dann öffentlich mit freien Actions; Redaktions-Repos privat ohne CI | 0 |
| Sveltia CMS, Renovate, REUSE | 0 |
| Optional: Cloudflare Stream für Videos ohne YouTube | 5 USD je 1.000 gespeicherte plus 1 USD je 1.000 abgespielte Minuten |
| Optional: Workers-Bezahltarif für Eingangsbestätigungen oder Senden als `kontakt@` | ab 5 USD im Monat je Konto |

KI-Werkzeuge für Entwicklung und Texte sind hier nicht eingerechnet; sie laufen über die jeweils eigenen Abos.

## Offene Punkte

Der Name der Organisation muss vor Phase 0 feststehen; die Inhaltsfragen bis Phase 3, Julias Fragen bis Phase 6.

**Vor dem Start**

- [ ] Englischen Namen der GitHub-Organisation wählen und Verfügbarkeit prüfen; zweite Person als Inhaber benennen.
- [ ] Wer aus dem Ensemble schickt Textänderungen und bestätigt die Entwürfe?

**Inhalte vom Ensemble (im Entwurf mit \* markiert)**

- [ ] Besetzungsauswahl an acht Mitglieder anpassen: Die Auswahl endet beim Sextett (Faktenband nennt „2–8“, #148).
- [ ] Porträts und Kurzbeschreibungen für Achim Thanner (Schlagzeug) und Lena Thanner (Violine); prüfen, ob ein neues Gruppenfoto nötig ist.
- [x] Honorar bestätigt: Preise nur noch in der Checkliste, Anlässe als Beispiele (#157).
- [x] Stornoregel „bis vier Wochen vorher kostenfrei“ bestätigt (#148).
- [x] Bildrechte für die Fotos von michaelsetz.com und die Ballfotos des Musikvereins Gomaringen liegen dem Inhaber schriftlich vor (22.12.2026, #197).
- [ ] Je ein Zitat von einem Firmenkunden und einem Hochzeitspaar, mit Name, Funktion und Anlass.
- [x] YouTube-Video bestätigt: `QCPkivhIM8o`, wie auf der alten Seite (22.12.2026).
- [ ] Welche Sprachen die Seite anbietet: nur Deutsch oder zusätzlich Englisch.

**Julia Werner**

- [ ] Ziel der Seite: Engagements bei Veranstaltern und Agenturen, Konzertpublikum oder beides.
- [ ] Zugang zu Wix und zur Inhaber-E-Mail der Domain; beruht die Seite auf einer Wix-Vorlage?
- [ ] Wo die Videos liegen, wie viele es sind und welche gezeigt werden dürfen.
- [ ] Fotos für Presse und Portfolio auswählen und mit den Fotograf:innen Nutzung, Weitergabe durch Agenturen und Bildnachweis klären.
- [ ] URL-Schema und Sprachen: englische Wix-Pfade wie `/calendar` behalten oder auf deutsche Pfade mit Englisch unter `/en/` umstellen.
- [ ] Richtigen Facebook-Link klären; der heutige zeigt auf einen Platzhalter der Wix-Vorlage.
- [x] Galerie und Portfolio-PDF für Agenturen kommen dazu (31.12.2026).
- [ ] Galerie, Drucklayout des Portfolios und Pressebereich im Entwurf ergänzen; der erste Entwurf enthält sie nicht.
- [ ] Portfolio nur auf Deutsch oder auch auf Englisch?
- [ ] Einzelne Pressefotos in hoher Auflösung zum Download anbieten, wie im Pressebereich geplant, oder reicht das Portfolio?
- [ ] Anfrageformular oder nur Kontaktdaten? Der erste Entwurf enthält kein Formular.
- [ ] Terminarchiv nach Spielzeit (wie im ersten Entwurf) oder nach Kalenderjahr gliedern?

## Quellen

Grundlage für das Salonensemble ist der Claude-Design-Export vom 11.12.2026. Webquellen abgerufen im Dezember 2026:

- [Cloudflare: Migrate from Pages to Workers](https://developers.cloudflare.com/workers/static-assets/migrate-from-pages/)
- [Cloudflare: Workers Limits](https://developers.cloudflare.com/workers/platform/limits)
- [Cloudflare: Header für Static Assets](https://developers.cloudflare.com/workers/static-assets/headers/)
- [Cloudflare: Email Service, Preise](https://developers.cloudflare.com/email-service/platform/pricing/) und [send\_email-Bindungen](https://developers.cloudflare.com/email-service/configuration/send-bindings/)
- [Cloudflare: Kontomitglieder verwalten](https://developers.cloudflare.com/fundamentals/manage-members/manage/)
- [Cloudflare: One-Click Access für Workers](https://developers.cloudflare.com/changelog/2025-10-03-one-click-access-for-workers) und [One-time PIN](https://developers.cloudflare.com/cloudflare-one/identity/idp-integration/one-time-pin)
- [Cloudflare: R2-Preise](https://developers.cloudflare.com/r2/pricing/), [R2-Limits](https://developers.cloudflare.com/r2/platform/limits) und [Stream-Preise](https://developers.cloudflare.com/stream/pricing)
- [Cloudflare Registrar](https://www.cloudflare.com/de-de/domains/)
- [Astro 7.0](https://astro.build/blog/astro-7/), [Astro: Fonts](https://docs.astro.build/de/guides/fonts), [Astro joins Cloudflare](https://blog.cloudflare.com/astro-joins-cloudflare/)
- [Sveltia CMS](https://github.com/sveltia/sveltia-cms) und [Sveltia CMS Authenticator](https://github.com/sveltia/sveltia-cms-auth)
- [GitHub: Pläne und Funktionen](https://docs.github.com/en/get-started/learning-about-github/githubs-plans)
- [REUSE-Spezifikation](https://reuse.software)
- [KERN UX-Standard wird Produkt des IT-Planungsrats](https://www.hamburg.de/politik-und-verwaltung/behoerden/senatskanzlei/aktuelles/pressemeldungen/kern-ux-standard-wird-produkt-des-it-planungsrats-1192526)
- [IHK Schwaben: Barrierefreiheitsstärkungsgesetz](https://www.ihk.de/schwaben/produktmarken/beratung-und-service/recht-und-steuern/digitalisierung-und-e-commerce/barrierefreiheitsstaerkungsgesetz-6292836)
- [WordPress.com: Domain übertragen](https://wordpress.com/support/domains/transfer-domain-registration/) und [Wix: Domain wegtransferieren](https://support.wix.com/en/article/can-i-move-my-wix-domain-to)
- [TDDDG § 19](https://ra.de/g/ttdsg-19), [EU-Kommission: CRA und Open Source](https://digital-strategy.ec.europa.eu/en/policies/cra-open-source)
- [mattpocock/skills](https://github.com/mattpocock/skills/), [Kent Beck: Genie wants to leap](https://newsletter.kentbeck.com/p/genie-wants-to-leap)
- [julia-werner.com](https://www.julia-werner.com/) mit [Kalender](https://www.julia-werner.com/calendar) und [Galerie](https://www.julia-werner.com/gallery)
