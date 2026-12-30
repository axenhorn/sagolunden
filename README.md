# Sagolunden (Lumina Grove)

Ett färgglatt match-3-spel i en sagovärld, av Studio Axenhorn.

**Pitch:** Byt plats på två magiska kristaller för att matcha 3 eller fler — varje match får en blomma att blomma i din egen sagoträdgård.

## Roller
- **Muse** — projektledare. Skriver uppgifter, granskar, testar, publicerar.
- **Codex** — senior utvecklare. Bygger koden från uppgiftsfiler i `tasks/`.
- **Christopher** — beställare och testare. Säger vad han vill ha till Muse, testar på iPhone.

## Så här jobbar vi (utan mellanhand)
1. Muse skriver en uppgift i `tasks/NNN-namn.md`.
2. Muse kör Codex lokalt: `scripts/run-codex.sh tasks/NNN-namn.md`
3. Codex bygger och rapporterar.
4. Muse granskar, kör publiceringskontroll, publicerar i `main`.
5. Vid fel: Muse skriver en ny uppgiftsfil och kör Codex igen.

## Speldesign
Se `docs/GDD.md`. Backlog i `docs/TASKS.md`.

## Status
Repoets startpunkt, 2026-12-30: här ligger bara scaffolden och
dokumentationen (AGENTS.md, speldesign, backlog, uppgift 001 och
Codex-scriptet). **Ingen spelkod finns i repot ännu** — inga
`index.html`, `style.css` eller `app.js`.

Bakgrund: Codex körde uppgift 001 den 29 december 2026 men träffade
ChatGPT:s användningsgräns direkt och byggde ingenting. Muse byggde
då v0.1 själv som en Space (slug `sagolunden`), där Christopher
testar spelet nu. Den versionen är inte kopierad hit.

Nästa steg: bygg v0.1 som ren HTML/CSS/JS i repo-roten
(`index.html`, `style.css`, `app.js`, ingen build-step), eller
exportera Space-koden hit och anpassa den till repo-reglerna i
AGENTS.md. Se `docs/GDD.md`, `docs/TASKS.md` och
`tasks/001-match3-karna.md`.

## Teknik
Ren HTML/CSS/JS, ingen build-step. Sparning i `localStorage` (`sagolunden_v01`). Ingen server, inga köp, inga annonser i v0.1.
