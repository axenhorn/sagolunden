# Sagolunden — världens mest spelade spel, som sagovärld
### Research, spelmekanik och Codex-prompt för första prototypen
**Datum:** 29 december 2026
**Beställare:** Christopher Axenhorn, Studio Axenhorn
**Mål:** Ett enkelt, färgglatt spel som vem som helst förstår på 10 sekunder — i nivå med Candy Crush, Royal Match och Block Blast — men med en egen sagovärld.

---

## 1. Research: Världens mest spelade spel idag

### Topplistan 2025–2026 (nedladdningar och dagliga spelare)

| Spel | Vad det är | Siffror som spelar roll |
|---|---|---|
| **Block Blast!** | Dra block på 8×8, fyll rad/kolumn | **#1 mest nedladdade i världen 2025, ca 368 miljoner nedladdningar**, 70 miljoner dagliga spelare |
| **Roblox** | Plattform med spel gjorda av användare | 129,7 miljoner månatliga spelare, 76 miljoner dagliga |
| **Candy Crush Saga** | Match-3, byt plats på godis | 87,9 miljoner månatliga, 53,8 miljoner dagliga. Över $20 miljarder i intäkter totalt, på topp 93 miljoner dagliga spelare |
| **Royal Match** | Match-3 + kungligt bygge | 45,8 miljoner månatliga, 9,8 miljoner dagliga, ca 5 sessioner/dag, 18 min/session. #2 på USA:s topplista för intäkter nov 2026, $3,5 miljarder totalt |
| **Monopoly GO!** | Brädspel + tärning/slot | 16M+ månatliga, nästan 7 sessioner/dag, över $3 miljarder på 18 månader |
| **Subway Surfers** | Endless runner | 191 miljoner nedladdningar 2025 |
| **Free Fire Max** | Battle royale | 148 miljoner nedladdningar första halvåret 2026 — #1 då |
| **Gardenscapes / Homescapes / Fishdom** | Match-3 + renovera trädgård/hus/akvarium | Över 100 miljoner nedladdningar för Gardenscapes |
| **Travel Town / Merge Mansion** | Merge-2 + bygge/berättelse | Merge är snabbast växande casual-genren 2024–2025, +82% intäkter YoY för Merge-2 |

**Slutsats från listan:** De som vinner på nedladdningar är de enklaste (Block Blast). De som vinner på pengar och långsiktighet är match-3 + en värld att bygga (Royal Match, Gardenscapes). Vårt spel ska ta det bästa från båda.

### De 7 lagarna alla vinnare följer

**1. En handling, 10 sekunder att lära sig**
Block Blast: "dra block på 8×8 och fyll en rad" — "Anyone can understand the game in a few seconds". Candy Crush: byt två godisar, matcha 3. Ingen tutorial, ingen meny-labyrint.

**2. En loop på 2–5 minuter, omstart på ett tryck**
"Build for 2–5 minute loops". Median-sessionen i casual är 3,1–3,5 minuter. När omstarten kostar nästan noll, blir "en gång till" automatiskt.

**3. Kaskader och överdriven feedback**
I Candy Crush faller nya godisar ner och kan matcha av sig själva — kedjereaktioner (cascades) där poängen växer. "Sometimes the falling pieces line up on their own and clear again with no extra move. That is a chain, also called a cascade, and it is where most big scores come from.". Plus blinkande färger, ljud, "Sweet!", "Divine!" — hjärnan tror att den är skickligare än den är.

**4. Variabel belöning + nära-miss**
Belöningen kommer inte varje gång, utan slumpmässigt — som en spelautomat. "Variable ratio reinforcement schedule — one of the most effective ways to sustain repetitive behavior.". Och att missa med 1 poäng eller 1 drag ("I was so close — I just need to try again") är den mest omspelade situationen i nivåbaserade spel.

**5. Lätta vinster först, sedan ett hinder i taget**
Tidiga nivåer är nästan omöjliga att förlora — det bygger självförtroende och vana. Sedan introduceras ett hinder i taget: choklad, lakrits, is, bomber. Svårighetskurvan växlar mellan lätt och svår, aldrig bara svår.

**6. En värld utanför brädet — meta-progression**
Detta är skillnaden mellan en fluga och ett spel som lever i åratal. Gardenscapes: vinn stjärnor i match-3, spendera dem på trädgården. Spel med berättelse/bygge har 26% kvar efter 30 dagar, mot 14% för rena hyper-casual-spel som Block Blast. "Meta progression is what turns a ten-minute novelty into a thirty-day habit, because it gives the player something that survives the session."

**7. Dagliga ritualer och lätt social friktion**
Liv som fylls på med tid (5 liv, 1 per 30 min), daglig belöning, streaks, events. Royal Match kör 220+ events. Monopoly GO! vinner på raids/stölder mellan vänner — inte på att "dela med vänner". Och stora combos är gjorda för kort video: "Because anyone watching understands the game instantly, those videos work as free advertising."

### Vad vi INTE kopierar
- Ingen timer som stressar (Block Blast bevisar att det inte behövs).
- Ingen pay-to-win i prototypen. Inga loot boxes, ingen energi som säljs i prototypen.
- Ingen kopia av Candy Crushs godis eller Royal Matchs kung. Vi bygger en egen värld.

---

## 2. Spelet: SAGOLUNDEN (arbetsnamn: Lumina Grove)

### Pitchen i en mening
**Byt plats på två magiska kristaller för att matcha 3 eller fler — varje match får en blomma att blomma i din egen sagoträdgård.**

### Varför just detta?
- **Match-3** = bevisat, alla förstår det, Candy Crush + Royal Match är topp 5 på intäkter.
- **Block Blast-lärdomen** = ingen timer, lugnt tempo, tänk i din egen takt.
- **Gardenscapes-lärdomen** = matcherna bygger något bestående: en trädgård som växer.
- **Merge-lärdomen** = samla och utveckla varelser, den snabbast växande genren.
- **Sagovärlden** = ingen annan topp-10-titel äger sagoskogen. Färgglad, mjuk, magisk — inte godis, inte kungar.

### Kärnloopen (30 sekunder, om och om igen)
1. **Se målet:** "Samla 12 blå kristaller + 8 rosa på 20 drag."
2. **Gör ett drag:** Dra/swipa två intilliggande kristaller för att byta plats.
3. **Få belöning direkt:** Matchen exploderar i färg + ljud + poäng. Kristaller ovanför faller ner och kan skapa en kaskad — gratis extra match, x2, x3-poäng.
4. **Se framsteg:** Blommor blommar i trädgården i bakgrunden. En mätare fylls.
5. **Vinn eller nästan-vinn:** Klarar du målet — stjärnor (1–3), kronblad, nästa nivå låses upp. Missar du med 1–2 — "Så nära! 1 blomma kvar!" + omstart på ett tryck.

**Session:** 2–3 minuter per nivå. Perfekt för bussen, kön, soffan.

### Brädet och bitarna
- **Bräde:** 8×8, som Bejeweled/Candy Crush. 6 färger i början (senare 5 på lätta nivåer, 6–7 på svåra).
- **Bitar:** Magiska kristaller i sagofärger — safirblå, rosenrosa, smaragdgrön, solgul, ametistlila, månvit. Varje färg har en egen form + ansikte (liten, glad varelse i kristallen) så att spelet funkar även för färgblinda.
- **Specialbitar (skapas av spelaren, inte köps):**
- **4 i rad = Eldfluga:** rensar en hel rad/kolumn när den matchas.
- **5 i rad = Regnbågsfe:** rensar alla av en färg.
- **L/T-form = Blomsterbomb:** exploderar 3×3, två gånger.
- **Kombinera två specialbitar = Mega-fe:** rensar halva brädet, stor show.
- **Hinder — ett i taget, aldrig alla på en gång:**
- Nivå 1–5: inga hinder. Bara lär dig matcha.
- Nivå 6+: **Törnbuskar** — behöver 1 match bredvid för att försvinna.
- Nivå 11+: **Frostad dagg** — biten är frusen, matcha den två gånger.
- Nivå 16+: **Spindelnät** — biten kan inte flyttas förrän nätet bryts.
- Senare: **Stenmurar, mörka moln** (blockerar fallande bitar).

### Meta-världen: Din sagoträdgård
Detta är spelets hjärta utanför brädet — anledningen att komma tillbaka i morgon.
- Varje vunnen nivå ger **kronblad** (valuta) + **stjärnor**.
- Kronblad spenderas i trädgården: plantera en svamphus, bygg en damm, väck en fe, lås upp ett nytt område (Ängen → Svampskogen → Kristallgrottan → Slottet i molnen).
- **12 fe-vänner att samla:** varje fe har en kraft i spelet (t.ex. Luma ger +1 drag var 10:e nivå, Brum hjälper mot törnbuskar). Fesamlingen är spelets "gotta catch 'em all".
- Trädgården syns alltid — i bakgrunden under spelet blommar det du redan har byggt. Du spelar inte bara en nivå, du odlar en plats.
- **Daglig ritual (i prototypen, enkel):** Daglig gåva (kronblad), streak-kalender. Inga liv som tar slut i v0.1 — vi testar först om spelet är kul utan bestraffning.

### Känsla och stil: Sagovärld
- **Färger:** Mättade, varma pasteller på djup skogsgrön/blå bakgrund. Guld som accent. Aldrig grått, aldrig sterilt.
- **Ljud:** Mjuka pling, harpa, fågelkvitter. Inga hårda "buzz".
- **Animation:** Allt studsar, glittrar och blommar. En match ska kännas som fyrverkeri i miniatyr. Kaskader ska kännas som magi som händer av sig själv.
- **Berättelse (lätt):** Du är trädgårdens väktare. Mörkret har lagt törn över Sagolunden. Varje match du gör väcker skogen till liv igen. En mening per 10 nivåer — inte mer.
- **Tillgänglighet:** Stora knappar, en handling i taget, funkar med en hand på mobilen, funkar offline i prototypen.

### Svårighetskurva (King/Dream Games-modellen)
- Nivå 1–3: Vinstgrad ~95%. Spelaren ska känna sig briljant.
- Nivå 4–10: Introducera mål-typerna en i taget (samla färg, rensa gelé/blommor, få ner fe-nyckeln till botten).
- Nivå 11+: Var tredje nivå är en "choke point" — svår, men alltid möjlig. Efter en svår nivå kommer alltid en lätt.
- **Nära-miss-design:** Målet ska ofta vara synligt nära vid förlust ("2 kvar!") — men aldrig fejkat. Ärlig nära-miss, inte riggad.

### Vad som gör det beroendeframkallande — ärligt
1. Mönsterigenkänning är i sig njutbart (hjärnan älskar att hitta mönster).
2. Kaskader = variabel belöning, du vet aldrig om nästa fall blir en kedja.
3. Trädgården = ägande och framsteg som överlever sessionen.
4. Samlingen = "bara en fe till".
5. Omedelbar omstart = friktionen att sluta är högre än att fortsätta en gång till.

---

## 3. Prototyp v0.1 — vad Codex ska bygga (och INTE bygga)

**Plattform:** Webbapp, mobil-först (iPhone), funkar i webbläsaren. Samma stack som Christophers andra appar: ren HTML/CSS/JS, ingen build-step, localStorage för sparning. Senare: app-butiker.

**MÅSTE finnas i v0.1:**
- 8×8 match-3-bräde, swipe/drag + klick-klick, funkar med touch.
- 20 nivåer, handgjorda (inte slumpade): 5 lätta, 5 samla-färg, 5 rensa-blommor, 5 få-ner-nyckeln.
- Mål, drag-räknare, poäng, stjärnor 1–3, vinst/förlust-skärm med "Spela igen" på ett tryck.
- Specialbitar: Eldfluga (4-match), Regnbågsfe (5-match), Blomsterbomb (L/T).
- Kaskader med multiplikator, partiklar, ljud (Web Audio, ingen fil behövs).
- 2 hinder: Törnbuskar + Frostad dagg.
- Sagoträdgården v0.1: En vy där kronblad spenderas på 6 saker (3 blommor, svamphus, damm, fe). Trädgården sparas i localStorage.
- Nivå-karta: En slingrande stig genom skogen, 20 noder, låsta/öppna/klara.
- Daglig gåva (enkel).
- Responsivt, 60 fps-känsla, inga laggiga animationer.

**FÅR INTE finnas i v0.1 (medvetet):**
- Inga in-app-köp, inga liv/energi, inga annonser, ingen inloggning, ingen server/backend, ingen multiplayer, ingen chatt.
- Inga 100 nivåer — 20 bra nivåer slår 100 slumpade.
- Ingen GTM/GA4 i prototypen (läggs på senare, som i övriga appar).

**Definition of Done (projektledar-nivå):**
- En person som aldrig spelat förstår spelet på 10 sekunder utan text-tutorial — bara genom att se brädet och prova ett drag.
- Nivå 1 klaras på under 90 sekunder.
- En kaskad på 3+ steg känns och låter som en belöning.
- Spelet startar på under 2 sekunder på iPhone, funkar offline efter första laddningen.
- Inga döda lägen: om inga drag finns, blandas brädet om automatiskt med animation.

---

## 4. CODEX-PROMPT — kopiera allt nedan och klistra in till Codex

> **ROLL — LÄS DETTA FÖRST**
> Du är Codex, och du agerar nu som **professionell projektledare på nivå med King, Dream Games och Supercell**, som styr ett team av seniora spelutvecklare.
> Jag (Muse) är din motpart och projektledare på beställarsidan, med samma nivå och samma ansvar: vi levererar inte kod som "fungerar ungefär", vi levererar ett spel som känns färdigt, polerat och beroendeframkallande från första testet.
> Arbeta som ett senior team skulle göra: planera först, bygg i små verifierbara steg, testa varje steg som en spelare, och leverera aldrig en halvfärdig feature. Om något i briefen är otydligt, välj den lösning som gör spelet roligare och enklare att förstå — och skriv tydligt i din leverans vad du valde och varför.
>
> **UPPDRAG**
> Bygg den första spelbara prototypen (v0.1) av **SAGOLUNDEN (Lumina Grove)** — ett färgglatt match-3-spel i en sagovärld, för webbläsaren, mobil-först.
>
> **PITCH**
> Byt plats på två magiska kristaller för att matcha 3 eller fler. Varje match får en blomma att blomma i din egen sagoträdgård. Enkelt som Candy Crush, lugnt som Block Blast, med en värld att bygga som i Gardenscapes.
>
> **TEKNISK RAM (obligatorisk)**
> - Ren HTML/CSS/JavaScript, inga ramverk, ingen build-step. Tre filer: `index.html`, `style.css`, `app.js` (plus `assets/` för bilder/ljud om du genererar egna, annars CSS/SVG/Web Audio).
> - Mobil-först, responsiv, touch + mus. Fungerar på iPhone i Safari. Startar på <2 sekunder.
> - All sparning i `localStorage` under nyckeln `sagolunden_v01`. Ingen server, ingen inloggning, inga in-app-köp, inga annonser, ingen energi/liv i v0.1.
> - Ljud via Web Audio API (syntetiserat, inga externa filer som kan saknas). Ljud av/på-knapp, alltid på som default i testet.
> - Följ Christophers regel för alla hans projekt: ändringar direkt i `main`, inga branches eller pull requests.
>
> **KÄRNSPEL — DETTA MÅSTE SITTA**
> 1. Bräde 8×8, 6 kristallfärger (safirblå, rosenrosa, smaragdgrön, solgul, ametistlila, månvit). Varje färg har unik form + ansikte (SVG/CSS), så spelet funkar för färgblinda.
> 2. Byt plats på två intilliggande bitar (swipe eller klicka-klicka). Ogiltigt drag studsar tillbaka. Giltigt drag: matchade bitar försvinner, bitar ovanför faller, nya faller in uppifrån. Kaskader ger poängmultiplikator x2, x3, x4… med stigande tonhöjd och större partiklar.
> 3. Specialbitar: 4 i rad = Eldfluga (rensar rad/kolumn), 5 i rad = Regnbågsfe (rensar alla av en färg), L/T-form = Blomsterbomb (3×3, två gånger). Kombinera två specialbitar för mega-effekt. Visa tydligt vad varje specialbit gör när den skapas (animation + ikon).
> 4. Om inga drag finns: blanda om brädet automatiskt med animation och texten "Skogen blandar om…".
> 5. Mål-typer (fördela över 20 nivåer): (a) Samla X av en färg, (b) Rensa X blomster-rutor (matcha på rutan), (c) Få ner fe-nyckeln till botten. Visa målet stort före varje nivå och litet under spelet, med framsteg.
> 6. Drag-begränsning per nivå (t.ex. 20 drag). Vinst = 1–3 stjärnor efter poäng. Förlust = "Så nära! X kvar!" + stor knapp "Försök igen" (omstart på ett tryck, ingen straffskärm).
> 7. Hinder i v0.1: Törnbuskar (1 match bredvid tar bort) från nivå 6, Frostad dagg (frusen bit, 2 matcher) från nivå 11. Introducera varje hinder med en kort, visuell hint första gången — max 1 mening.
> 8. Nivåer: 20 handgjorda nivåer i en konfigurationsfil/array i `app.js` (mål, drag, hinder, layout). Nivå 1–3 ska vara nästan omöjliga att förlora. Var tredje svår nivå följs av en lätt.
>
> **META-VÄRLD — SAGOTRÄDGÅRDEN**
> 9. Nivå-karta: en slingrande stig genom skogen med 20 noder (låst / öppen / klar med stjärnor). Klicka på en öppen nod för att spela.
> 10. Kronblad-valuta: vinst ger kronblad (bas + stjärnbonus). I trädgårdsvyn kan spelaren spendera kronblad på 6 saker: 3 blommor, svamphus, damm, 1 fe (Luma). Köpta saker syns direkt i trädgården och sparas. Trädgården ska synas som bakgrund/utsikt från kartan.
> 11. Daglig gåva: en enkel daglig belöning (kronblad) med datum-check i localStorage.
>
> **KÄNSLA — SAGOVÄRLD, INTE GODIS**
> 12. Visuellt: djup skogsgrön/blå bakgrund, mjuka pasteller, guld-accent, rundade former, glittrande partiklar vid varje match. Allt ska studsa mjukt (ease-out, 150–300 ms). Inget grått, inget sterilt.
> 13. Ljud: mjuka pling/harpa, stigande skala vid kaskader. Inga hårda buzz-ljud.
> 14. Copy på svenska i spelet (alla knappar, mål, meddelanden). Kod-kommentarer på engelska.
> 15. Ingen text-tutorial. Spelet ska förstås genom att se och prova: första nivån visar med en pulserande pil vilket drag som är möjligt, tills spelaren gjort sitt första drag.
>
> **LEVERANS — SÅ HÄR VILL JAG HA DET**
> - Leverera färdiga filer, redo att läggas i repo `axenhorn/sagolunden` (skapa repo-strukturen om den inte finns) direkt i `main`.
> - Skriv i ditt svar: (1) Vad du byggde, fil för fil, (2) Hur man testar det (öppna index.html, spela nivå 1–3, testa specialbitar, testa trädgården), (3) Vad du medvetet valde bort i v0.1 och varför, (4) De 3 största riskerna för att spelet inte känns kul — och hur du har minskat dem, (5) Förslag på nästa steg (v0.2) i prioriterad ordning.
> - Testa själv innan du levererar: spela nivå 1–5 i huvudet/koden, kontrollera att inga nivåer är omöjliga, att kaskader fungerar, att sparning överlever omladdning, och att spelet inte fastnar utan drag.
> - Definition of Done: En ny spelare förstår spelet på 10 sekunder, klarar nivå 1 på under 90 sekunder, och vill trycka "Nästa nivå" direkt efter vinst. Om det inte uppfylls, fixa det innan leverans — leverera inte en prototyp som bara "fungerar tekniskt".
>
> Börja nu. Planera kort, bygg sedan. Rapportera när v0.1 är spelbar.

---

## Källor (research, dec 2026)
- Block Blast #1 2025, 368M nedladdningar, 8×8, ingen timer
- Candy Crush: $20B+, 93M dagliga på topp, match-3 + kaskader + liv
- Royal Match: 45,8M MAU, ~5 sessioner/dag, #2 intäkter USA
- Monopoly GO!: $3B på 18 månader, ~7 sessioner/dag
- Gardenscapes/meta: 26% D30 vs 14% hyper-casual
- Merge-2: +82% YoY, snabbast växande casual-genren

*Detta dokument är arbetsunderlaget. Codex-prompten i avsnitt 4 är den som ska skickas — ordagrant.*
