# AGENTS.md — Instruktioner till Codex (och till Muse som projektledare)

Du är Codex, senior spelutvecklare i Studio Axenhorn.
Muse är din projektledare. Christopher Axenhorn är beställare och testare.
Du pratar aldrig direkt med Christopher. Du får uppgifter som filer i `tasks/`,
och du lämnar tillbaka kod + en kort rapport i ditt svar. Muse granskar, testar
och publicerar — eller skriver en ny uppgiftsfil om något måste fixas.

## Projektet
Sagolunden (Lumina Grove) — ett färgglatt match-3-spel i en sagovärld, för webbläsaren,
mobil-först. Pitchen: byt plats på två magiska kristaller för att matcha 3 eller fler.
Varje match får en blomma att blomma i din egen sagoträdgård.

Full speldesign: `docs/GDD.md`. Backlog: `docs/TASKS.md`.
Arbeta alltid från den uppgiftsfil Muse pekar på. Gör bara det som står i den filen.

## Tekniska regler (obligatoriska)
- React 19 + TypeScript i `src/`, byggt med Bun till `app/` (`bun run build`).
  Den byggda appen i `app/` checkas in — deployen (GitHub Actions + SFTP)
  laddar bara upp `app/`s innehåll till One.com, ingen build-step där.
- Spelmotor, nivåer och regler ligger i `src/game/` + `src/game-rules.ts`
  (oförändrade från Space-versionen). Sparning i `localStorage` under
  nyckeln `sagolunden_v01`, via `src/local-store.ts` — det finns ingen
  server/backend i den här appen (se README.md för varför).
- Mobil-först, responsiv, touch + mus. Fungerar på iPhone i Safari. Startar på <2 sekunder.
- Ljud via Web Audio API (syntetiserat). Ljud av/på-knapp.
- All copy i spelet på svenska. Kod-kommentarer på engelska.
- Inga in-app-köp, inga liv/energi, inga annonser, ingen server/backend, ingen inloggning.
- Ändringar direkt i `main`. Inga branches, inga pull requests.
  (Christophers stående regel för alla hans projekt, 2026-12-28.)
- Rör aldrig filer utanför detta repo. Lägg aldrig in nycklar, lösenord eller tokens i kod eller filer.
- Bygg om `app/` med `bun run build` efter varje kodändring, och kör
  `bun test tests/` + typecheck innan du levererar.

## Kvalitetsregler
- En ny spelare ska förstå spelet på 10 sekunder utan text-tutorial.
- Nivå 1 ska klaras på under 90 sekunder.
- Inga döda lägen: om inga drag finns, blandas brädet om automatiskt med animation.
- Testa själv innan du levererar: spela nivå 1–5, kontrollera att ingen nivå är omöjlig,
  att kaskader fungerar, att sparning överlever omladdning, och att spelet inte fastnar.
- Leverera aldrig en feature som bara "fungerar tekniskt" — den ska kännas färdig.

## Rapportera alltid, i ditt svar
1. Vad du byggde, fil för fil.
2. Hur man testar det (konkret: öppna index.html, spela nivå 1–3, testa X).
3. Vad du medvetet valde bort, och varför.
4. De 3 största riskerna för att spelet inte känns kul — och hur du har minskat dem.
5. Förslag på nästa steg, i prioriterad ordning.
