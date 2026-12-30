# Uppgift 001 — Match-3-kärnan, 20 nivåer, sagoträdgård v0.1
**Status:** todo — redo att köras av Codex när Codex är inloggad
**PM:** Muse. **Utvecklare:** Codex.

## Mål
En spelbar prototyp av Sagolunden i webbläsaren, mobil-först, som en ny spelare förstår på 10 sekunder.

## Scope — MÅSTE finnas
1. Bräde 8×8, 6 kristallfärger (safirblå, rosenrosa, smaragdgrön, solgul, ametistlila, månvit). Varje färg: unik form + ansikte (SVG/CSS), så spelet funkar för färgblinda.
2. Byt plats på två intilliggande bitar (swipe eller klicka-klicka). Ogiltigt drag studsar tillbaka. Giltigt drag: matchade bitar försvinner, bitar ovanför faller, nya faller in uppifrån. Kaskader ger poängmultiplikator x2, x3, x4… med stigande tonhöjd och större partiklar.
3. Specialbitar: 4 i rad = Eldfluga (rensar rad/kolumn), 5 i rad = Regnbågsfe (rensar alla av en färg), L/T-form = Blomsterbomb (3×3, två gånger). Kombinera två specialbitar för mega-effekt. Visa tydligt vad varje specialbit gör när den skapas.
4. Om inga drag finns: blanda om brädet automatiskt med animation och texten "Skogen blandar om…".
5. Mål-typer, fördelade över 20 nivåer: (a) Samla X av en färg, (b) Rensa X blomster-rutor, (c) Få ner fe-nyckeln till botten. Visa målet stort före varje nivå och litet under spelet, med framsteg.
6. Drag-begränsning per nivå (t.ex. 20 drag). Vinst = 1–3 stjärnor efter poäng. Förlust = "Så nära! X kvar!" + stor knapp "Försök igen" (omstart på ett tryck).
7. Hinder: Törnbuskar (nivå 6+, 1 match bredvid tar bort) och Frostad dagg (nivå 11+, frusen bit, 2 matcher). Introducera varje hinder med en kort, visuell hint första gången — max 1 mening.
8. Nivåer: 20 handgjorda nivåer i en konfigurations-array i `app.js` (mål, drag, hinder, layout). Nivå 1–3 ska vara nästan omöjliga att förlora. Var tredje svår nivå följs av en lätt.
9. Nivå-karta: slingrande stig genom skogen med 20 noder (låst / öppen / klar med stjärnor).
10. Sagoträdgården v0.1: kronblad-valuta vid vinst. Spendera på 6 saker: 3 blommor, svamphus, damm, 1 fe (Luma). Köpta saker syns direkt och sparas i `localStorage` (`sagolunden_v01`).
11. Daglig gåva: enkel daglig belöning (kronblad) med datum-check i localStorage.
12. Känsla: djup skogsgrön/blå bakgrund, pasteller, guld-accent, rundade former, partiklar vid match. Mjuka Web Audio-plings, stigande skala vid kaskader. Ljud av/på-knapp. Ingen text-tutorial — första nivån visar med pulserande pil vilket drag som är möjligt, tills första draget är gjort. All copy på svenska.

## Får INTE finnas
In-app-köp, liv/energi, annonser, inloggning, server/backend, multiplayer. Inga 100 nivåer — 20 bra nivåer.

## Teknik
Ren HTML/CSS/JS, inga ramverk, ingen build-step: `index.html`, `style.css`, `app.js` i repo-roten. Responsivt, touch + mus, iPhone/Safari. Start <2 sek.

## Definition of Done
- Ny spelare förstår spelet på 10 sekunder, klarar nivå 1 på under 90 sekunder, vill trycka "Nästa nivå" direkt efter vinst.
- Ingen nivå är omöjlig. Kaskader fungerar. Sparning överlever omladdning. Spelet fastnar aldrig utan drag.
- Rapportera enligt `AGENTS.md`: vad du byggde, hur man testar, vad du valde bort, 3 största risker, nästa steg.
