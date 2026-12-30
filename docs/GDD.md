# Sagolunden — Game Design Document (v0.1)

## Pitch
Byt plats på två magiska kristaller för att matcha 3 eller fler. Varje match får en blomma att blomma i din egen sagoträdgård. Enkelt som Candy Crush, lugnt som Block Blast, med en värld att bygga som i Gardenscapes.

## Kärnloop (2–3 min per nivå)
1. Se målet: t.ex. "Samla 12 blå + 8 rosa på 20 drag."
2. Byt plats på två intilliggande kristaller (swipe eller klicka-klicka).
3. Matchen exploderar i färg + ljud + poäng. Kristaller faller ner, kaskader ger x2, x3…
4. Blommor blommar i trädgården. En mätare fylls.
5. Vinst: 1–3 stjärnor, kronblad, nästa nivå. Förlust: "Så nära! X kvar!" + "Försök igen" på ett tryck.

## Bräde och bitar
- 8×8. 6 färger i början: safirblå, rosenrosa, smaragdgrön, solgul, ametistlila, månvit.
- Varje färg har unik form + ansikte, så spelet funkar för färgblinda.
- Specialbitar (skapas av spelaren):
  - 4 i rad = Eldfluga (rensar rad/kolumn)
  - 5 i rad = Regnbågsfe (rensar alla av en färg)
  - L/T-form = Blomsterbomb (3×3, två gånger)
  - Två specialbitar ihop = mega-effekt.
- Hinder, ett i taget: Törnbuskar (nivå 6+, 1 match bredvid), Frostad dagg (nivå 11+, 2 matcher), Spindelnät (senare).

## Mål-typer
(a) Samla X av en färg, (b) Rensa X blomster-rutor, (c) Få ner fe-nyckeln till botten.

## Meta: Sagoträdgården
- Vinst ger kronblad + stjärnor.
- Kronblad spenderas på trädgården: blommor, svamphus, damm, fe:er (12 att samla).
- Nivå-karta: slingrande stig genom skogen, 20 noder.
- Daglig gåva (enkel).

## Känsla
Djup skogsgrön/blå bakgrund, mjuka pasteller, guld-accent, rundade former, glittrande partiklar.
Mjuka pling/harpa, inga hårda buzz-ljud. Allt studsar mjukt (150–300 ms).
Berättelse, lätt: du är trädgårdens väktare, mörkret har lagt törn över Sagolunden, varje match väcker skogen.

## Svårighet
Nivå 1–3: nästan omöjliga att förlora (~95% vinst). Var tredje svår nivå följs av en lätt.
Nära-miss ska vara ärlig och synlig ("2 kvar!"), aldrig fejkad.

## Får INTE finnas i v0.1
In-app-köp, liv/energi, annonser, inloggning, server/backend, multiplayer.
