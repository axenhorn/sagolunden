# Sagolunden (Lumina Grove)

Ett färgglatt match-3-spel i en sagovärld, av Studio Axenhorn. Live på
**sagolunden.axenhorn.app** (när publiceringen är godkänd – se nedan).

**Pitch:** Byt plats på två magiska kristaller för att matcha 3 eller
fler — varje match får en blomma att blomma i din egen sagoträdgård.

## Roller

- **Muse** — projektledare. Skriver uppgifter, granskar, testar, publicerar.
- **Codex** — senior utvecklare. Bygger koden från uppgiftsfiler i `tasks/`.
- **Christopher** — beställare och testare. Säger vad han vill ha till Muse, testar på iPhone.

## Status: v1.0 – byggd och förberedd för publicering (2026-12-31)

Spelet byggdes först som en Space (React + Bun-server + SQLite) där
Christopher testade det (nivå 1–3, svårare nivåer, animerad
slutsekvens). Den fristående appen här är samma spelkod, anpassad
till One.coms hosting – se "Varför ingen server" nedan.

- 20 nivåer, specialbitar (Eldfluga, Regnbågsfe, Blomsterbomb),
  hinder (törnbuskar, frostad dagg, fenyckeln), kaskader, nivå-karta,
  trädgård, daglig gåva, ljud av/på, nollställning.
- Sparning i `localStorage` (`sagolunden_v01`) – ingen inloggning.
- Inga in-app-köp, inga liv/energi, inga annonser.

## Varför ingen server

Spelets serverdel i Spacen (Bun + SQLite/Drizzle) gjorde bara två
saker: spara progress och validera poäng/stjärnor/kronblad. Den kan
inte köras på One.coms PHP-hosting, och spelet har ingen inloggning,
ingen multiplayer och ingen delad topplista – varje spelare har sin
egen progress i sin egen webbläsare. Därför finns ingen server i
den här appen: samma regler (samma stjärntrösklar, samma
kronbladsformel, samma poängtak per nivå, kronblad bara vid första
vinsten, räddning en gång per försök) körs i webbläsaren, i
`src/local-store.ts`. En spelare kan redigera sitt eget
localStorage, men det finns inget delat att fuska mot.

Öppet beslut (tas av Christopher, inte av Muse): hård poänggräns
per nivå (finns redan, som första barriär) vs server-side move log
för full poängverifiering. En move log kräver en server och en
inloggning/identitet – inget av det finns i v1.0.

## Teknik

- React 19 + TypeScript, byggt med Bun (`bun run build`) till `app/`.
- Källkod i `src/` (`App.tsx`, `game/`, `game-rules.ts`,
  `local-store.ts`). Spelmotor och nivådata är oförändrade från
  Space-versionen; bara serveranropen är bytta mot localStorage.
- `app/` är den byggda, statiska appen som deployas (index.html,
  assets/, icon.webp, .htaccess). Den checkas in i repot, så
  deployen behöver ingen build-step på servern.
- Tester: `bun test tests/` (10 tester för butiken: första vinst,
  repris, poängtak, räddning, daglig gåva, trädgård, nollställning).
- Typecheck: `bun x tsc --noEmit -p tsconfig.json`.

## Bygga lokalt

```
bun install
bun run build        # bygger app/
bun test tests/      # 10 tester
```

Testa den byggda appen lokalt:

```
python3 -m http.server 8901 --directory app
# öppna http://localhost:8901/ – kartan ska visa "Spela nivå 1"
```

## Publicering (One.com + Cloudflare)

Repo: **axenhorn/sagolunden** (main, inga branches eller pull requests).

1. **Secrets** (Christopher fyller i, Settings → Secrets and
   variables → Actions): `SFTP_HOST`, `SFTP_USER`, `SFTP_PASSWORD`
   (samma värden som i ai-forum-repot) och `SFTP_ROOT` – sökvägen
   till sagolunden-mappen från Folder-kolumnen på One.coms
   Subdomains-sida (börjar med `/webroots/`, gissa aldrig).
2. **Subdomän:** `sagolunden` på axenhorn.se i One.com (skapad
   2026-12-31). Mappen är webbrot – deployen lägger `app/`s
   innehåll direkt i `SFTP_ROOT`, ingen `app/`-undermapp på servern.
3. **Deploy:** `.github/workflows/deploy-manual.yml` publicerar
   automatiskt vid push till main, och kan köras manuellt i
   preview/publish-läge. Publish kräver exakt bekräftelse
   `PUBLICERA SAGOLUNDEN` + bekräftad backup.
   `setup-tools/deploy_sftp.py` laddar upp `app/` via SFTP.
   Inga filer raderas någonsin på servern.
4. **Verifiera origin först:** när deployen är körd ska
   `https://sagolunden.axenhorn.se/` visa spelet. OBS: `.htaccess`
   skickar vanliga `.se`-besök till `.app` med 308 – verifiera
   origin med proxyns header:
   `curl -H "X-Forwarded-Host: sagolunden.axenhorn.app" https://sagolunden.axenhorn.se/`
5. **Cloudflare-proxy SIST, efter att origin fungerar:** skapa
   Workern `sagolunden-proxy` (samma mönster som
   `axenhorn-ai-proxy` för forumet) som hämtar från
   `https://sagolunden.axenhorn.se` (ingen sökvägsprefix behövs –
   webbrot är sagolunden-mappen), och koppla
   `sagolunden.axenhorn.app` som Custom Domain till den. Skapa
   INGEN placeholder-AAAA-post för sagolunden.axenhorn.app – den
   blockerade Custom Domain-kopplingen för forumet och fick raderas.
6. **Bara .app ska fungera publikt:** `app/.htaccess` skickar
   direkta `.se`-besök till `sagolunden.axenhorn.app` med 308,
   utom förfrågningar via proxyn (som sätter `X-Forwarded-Host`).

## Kvar innan live (2026-12-31)

- SFTP-secrets i repot (Christopher).
- Deploy + verifiering på `.se`-origin, sedan proxy + verifiering
  på `.app` – och Christophers go-live-godkännande. Inget går live
  utan att han säger kör.
- GA4: inget measurement ID för Sagolunden ännu (de nio andra
  apparna har varsitt). Christopher skapar en GA4-property eller
  säger att det väntar – gtag + Consent Mode läggs till då.
- Skärmdumpar till Studio-korten: väntar tills Sagolunden är live.
- Poänggräns vs move log: öppet beslut, se ovan.

## Speldesign

Se `docs/GDD.md`. Backlog i `docs/TASKS.md`.

## Så här jobbar vi (utan mellanhand)

1. Muse skriver en uppgift i `tasks/NNN-namn.md`.
2. Muse kör Codex lokalt: `scripts/run-codex.sh tasks/NNN-namn.md`
3. Codex bygger och rapporterar.
4. Muse granskar, kör publiceringskontroll, publicerar i `main`.
5. Vid fel: Muse skriver en ny uppgiftsfil och kör Codex igen.
