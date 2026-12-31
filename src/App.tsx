import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type ApiResponse } from "./api";

// Standalone top safe-area scrim (replaces the Space SDK's
// SafeAreaTopScrim): covers the phone status-bar inset with a fade.
function SafeAreaTopScrim({ backgroundColor = "#0d2140" }: { backgroundColor?: string }) {
  return (
    <div
      aria-hidden="true"
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        zIndex: 40,
        pointerEvents: "none",
        height:
          "calc(env(safe-area-inset-top, 0px) + min(2rem, env(safe-area-inset-top, 0px)))",
        backgroundColor,
        maskImage:
          "linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0) 100%)",
        WebkitMaskImage:
          "linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0) 100%)",
      }}
    />
  );
}
import { GARDEN_ITEMS, LEVELS } from "./game/data";
import { PlayScreen } from "./game/PlayScreen";
import { CrystalArt, FlowerBedArt, FrostArt, GardenScene, PetalIcon, StarIcon, ThornArt } from "./game/TileArt";
import { setSoundEnabled, sfx } from "./game/sound";

type GameStateData = ApiResponse<typeof api, "getState">;
type Screen =
  | { kind: "map" }
  | { kind: "garden" }
  | { kind: "play"; levelIdx: number; session: number };

export function App() {
  const queryClient = useQueryClient();
  const [screen, setScreen] = useState<Screen>({ kind: "map" });
  const [toast, setToast] = useState<string | null>(null);
  const [showHelp, setShowHelp] = useState(false);

  const stateQuery = useQuery({
    queryKey: ["state"],
    queryFn: () => api.getState({}),
  });
  const data = stateQuery.data;

  useEffect(() => {
    if (data) setSoundEnabled(data.soundOn);
  }, [data]);

  const showToast = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast((cur) => (cur === text ? null : cur)), 3600);
  };

  const soundMutation = useMutation({
    mutationFn: (on: boolean) => api.setSound({ on }),
    onMutate: (on) => {
      setSoundEnabled(on);
      queryClient.setQueryData<GameStateData>(["state"], (prev) =>
        prev ? { ...prev, soundOn: on } : prev,
      );
    },
    onError: () => showToast("Kunde inte spara ljudinställningen."),
  });

  const giftMutation = useMutation({
    mutationFn: () => api.claimDailyGift({}),
    onSuccess: (result) => {
      queryClient.setQueryData(["state"], result.state);
      if (result.ok) {
        sfx.gift();
        showToast(`Daglig gåva: +${result.petalsAwarded} kronblad!`);
      }
    },
    onError: () => showToast("Gåvan kunde inte hämtas just nu."),
  });

  const playLevel = (levelIdx: number) =>
    setScreen({ kind: "play", levelIdx, session: Date.now() });

  return (
    <div
      className="relative min-h-dvh text-[var(--text)]"
      style={{
        background:
          "linear-gradient(180deg, #0d2140 0%, #0b2e2a 42%, #0a2422 100%)",
      }}
    >
      <Fireflies />
      <SafeAreaTopScrim backgroundColor="#0d2140" />
      <div className="relative z-10 mx-auto flex min-h-dvh w-full max-w-xl flex-col">
        {screen.kind === "play" ? (
          <PlayScreen
            key={`${screen.levelIdx}-${screen.session}`}
            levelIdx={screen.levelIdx}
            petals={data?.petals ?? 0}
            onExit={() => setScreen({ kind: "map" })}
            onNext={() => playLevel(Math.min(screen.levelIdx + 1, LEVELS.length - 1))}
            onGarden={() => setScreen({ kind: "garden" })}
          />
        ) : (
          <>
            <header className="flex items-center gap-2 px-4 pt-3">
              <span
                className="flex items-center gap-1.5 rounded-full bg-black/35 py-1.5 pr-3.5 pl-2 font-display text-base font-extrabold"
                aria-label={`${data?.petals ?? 0} kronblad`}
              >
                <PetalIcon className="h-5 w-5" />
                {data?.petals ?? "…"}
              </span>
              <span className="flex items-center gap-1 rounded-full bg-black/35 px-3 py-1.5 font-display text-base font-extrabold" aria-label={`${totalStars(data)} stjärnor totalt`}>
                <StarIcon filled className="h-5 w-5" />
                {totalStars(data)}
              </span>
              <div className="ml-auto flex gap-2">
                <button
                  type="button"
                  aria-label="Så spelar du"
                  onClick={() => setShowHelp(true)}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 font-display text-lg font-extrabold active:scale-95"
                >
                  ?
                </button>
                <button
                  type="button"
                  aria-label={data?.soundOn ? "Stäng av ljud" : "Slå på ljud"}
                  onClick={() => soundMutation.mutate(!(data?.soundOn ?? true))}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-lg active:scale-95"
                >
                  {data?.soundOn ? "🔊" : "🔇"}
                </button>
              </div>
            </header>

            {stateQuery.isPending && (
              <p className="px-4 py-16 text-center font-display text-lg font-bold text-emerald-100">
                Väcker skogen…
              </p>
            )}
            {stateQuery.isError && (
              <div className="px-4 py-16 text-center">
                <p className="font-display text-lg font-bold">Skogen svarar inte just nu.</p>
                <button
                  type="button"
                  onClick={() => stateQuery.refetch()}
                  className="mt-4 rounded-full bg-amber-400 px-6 py-2.5 font-display font-extrabold text-amber-950 active:scale-95"
                >
                  Försök igen
                </button>
              </div>
            )}

            {data && screen.kind === "map" && (
              <MapScreen
                data={data}
                onPlay={playLevel}
                onGarden={() => setScreen({ kind: "garden" })}
                onClaimGift={() => giftMutation.mutate()}
                giftPending={giftMutation.isPending}
              />
            )}
            {data && screen.kind === "garden" && (
              <GardenScreen
                data={data}
                onBack={() => setScreen({ kind: "map" })}
                showToast={showToast}
              />
            )}
          </>
        )}
      </div>

      {toast && (
        <div
          role="status"
          className="fixed inset-x-0 bottom-8 z-[60] mx-auto w-fit max-w-[90vw] rounded-full bg-amber-300 px-5 py-2.5 text-center font-display font-extrabold text-amber-950 shadow-2xl"
          style={{ animation: "sg-pop-in 280ms ease-out" }}
        >
          {toast}
        </div>
      )}
      {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}
    </div>
  );
}

function totalStars(data: GameStateData | undefined): number {
  return data?.results.reduce((sum, r) => sum + r.stars, 0) ?? 0;
}

function Fireflies() {
  const flies = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => ({
        id: i,
        left: (i * 47 + 13) % 100,
        top: (i * 31 + 7) % 92,
        fx: ((i * 53) % 90) - 45,
        fy: ((i * 29) % 70) - 35,
        dur: 7 + (i % 6) * 1.7,
        delay: (i % 9) * 0.9,
        size: 3 + (i % 3),
      })),
    [],
  );
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
      {flies.map((f) => (
        <span
          key={f.id}
          className="absolute rounded-full bg-yellow-200"
          style={
            {
              left: `${f.left}%`,
              top: `${f.top}%`,
              width: f.size,
              height: f.size,
              boxShadow: "0 0 9px 2px rgba(253,224,71,0.75)",
              "--fx": `${f.fx}px`,
              "--fy": `${f.fy}px`,
              animation: `sg-firefly ${f.dur}s ease-in-out ${f.delay}s infinite`,
              opacity: 0,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

function MapScreen({
  data,
  onPlay,
  onGarden,
  onClaimGift,
  giftPending,
}: {
  data: GameStateData;
  onPlay: (levelIdx: number) => void;
  onGarden: () => void;
  onClaimGift: () => void;
  giftPending: boolean;
}) {
  const nextLevelIdx = Math.min(data.unlockedLevel, LEVELS.length) - 1;
  const allDone = data.results.length >= LEVELS.length;
  const currentRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // Only auto-scroll once the player is a few levels in; new players
    // should land on the garden and the big play button.
    if (data.results.length >= 4) {
      currentRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const nodePos = (i: number) => ({
    x: 50 + Math.sin(i * 0.85) * 31,
    y: i * 92 + 56,
  });
  const pathD = LEVELS.map((_, i) => {
    const p = nodePos(i);
    return `${i === 0 ? "M" : "L"} ${p.x * 4} ${p.y}`;
  }).join(" ");

  return (
    <main className="flex-1 px-4 pb-safe">
      <div className="relative mt-3 overflow-hidden rounded-[24px] border border-white/15 shadow-xl">
        <div className="aspect-[400/215]">
          <GardenScene owned={data.gardenItems} />
        </div>
        <button
          type="button"
          onClick={onGarden}
          className="absolute right-3 bottom-3 rounded-full bg-black/55 px-4 py-2 font-display font-extrabold text-white backdrop-blur-sm active:scale-95"
        >
          🌸 Min trädgård
        </button>
      </div>

      <p className="mt-4 text-center text-[15px] leading-snug text-emerald-100">
        Mörkret har lagt törn över Sagolunden. Matcha kristaller, väck blommorna
        och bygg upp din sagoträdgård igen, väktare.
      </p>

      <button
        type="button"
        onClick={() => onPlay(nextLevelIdx)}
        className="mt-4 w-full rounded-full bg-gradient-to-b from-amber-300 to-amber-500 py-4 font-display text-2xl font-extrabold text-amber-950 shadow-[0_7px_0_#92600a] transition active:translate-y-1 active:shadow-none"
      >
        {allDone
          ? `▶ Spela nivå ${nextLevelIdx + 1} igen`
          : data.results.length === 0
            ? "▶ Spela nivå 1"
            : `▶ Fortsätt på nivå ${nextLevelIdx + 1}`}
      </button>

      {data.dailyGiftAvailable && (
        <button
          type="button"
          onClick={onClaimGift}
          disabled={giftPending}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-pink-500/85 py-3 font-display text-lg font-extrabold text-white shadow-[0_5px_0_#9d174d] transition active:translate-y-1 active:shadow-none disabled:opacity-60"
        >
          🎁 Daglig gåva: +15 <PetalIcon className="h-5 w-5" />
        </button>
      )}

      <h2 className="mt-7 mb-1 text-center font-display text-xl font-extrabold">Stigen genom lunden</h2>

      <div className="relative mx-auto w-full max-w-[400px]" style={{ height: LEVELS.length * 92 + 40 }}>
        <svg
          className="absolute inset-0 h-full w-full"
          viewBox={`0 0 400 ${LEVELS.length * 92 + 40}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d={pathD} fill="none" stroke="rgba(231,216,183,0.35)" strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" />
          <path d={pathD} fill="none" stroke="rgba(253,246,233,0.75)" strokeWidth={3.5} strokeDasharray="1 14" strokeLinecap="round" />
        </svg>
        {LEVELS.map((level, i) => {
          const pos = nodePos(i);
          const result = data.results.find((r) => r.level === i + 1);
          const unlocked = i + 1 <= data.unlockedLevel;
          const isCurrent = i === nextLevelIdx && !allDone;
          return (
            <div
              key={level.name}
              className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
              style={{ left: `${pos.x}%`, top: pos.y }}
            >
              <button
                ref={isCurrent ? currentRef : undefined}
                type="button"
                disabled={!unlocked}
                onClick={() => onPlay(i)}
                aria-label={
                  unlocked
                    ? `Nivå ${i + 1}: ${level.name}${result ? `, ${result.stars} stjärnor` : ""}`
                    : `Nivå ${i + 1} är låst`
                }
                className={`flex h-[62px] w-[62px] items-center justify-center rounded-full font-display text-[22px] font-extrabold transition active:scale-90 ${
                  result
                    ? "bg-gradient-to-b from-emerald-300 to-emerald-500 text-emerald-950 shadow-[0_5px_0_#065f46]"
                    : unlocked
                      ? "bg-gradient-to-b from-amber-300 to-amber-500 text-amber-950 shadow-[0_5px_0_#92600a]"
                      : "bg-white/12 text-white/45 shadow-none"
                }`}
                style={
                  isCurrent
                    ? { animation: "sg-hint-pulse 1.1s ease-in-out infinite", outline: "3px solid rgba(251,191,36,0.9)", outlineOffset: 3 }
                    : undefined
                }
              >
                {unlocked ? i + 1 : "🔒"}
              </button>
              <span className="mt-1 flex h-4 items-center gap-0.5" aria-hidden="true">
                {result &&
                  [0, 1, 2].map((s) => (
                    <StarIcon key={s} filled={s < result.stars} className="h-3.5 w-3.5" />
                  ))}
              </span>
              <span
                className={`max-w-[110px] text-center text-[11px] leading-tight font-semibold ${
                  unlocked ? "text-emerald-100" : "text-white/40"
                }`}
              >
                {level.name}
              </span>
            </div>
          );
        })}
      </div>
      <p className="pb-4 text-center text-sm text-[var(--dim)]">
        {data.results.length} av {LEVELS.length} nivåer klara · {totalStars(data)} av {LEVELS.length * 3} stjärnor
      </p>
    </main>
  );
}

function GardenScreen({
  data,
  onBack,
  showToast,
}: {
  data: GameStateData;
  onBack: () => void;
  showToast: (text: string) => void;
}) {
  const queryClient = useQueryClient();
  const [confirmReset, setConfirmReset] = useState(false);

  const buyMutation = useMutation({
    mutationFn: (itemId: string) => api.buyGardenItem({ itemId }),
    onSuccess: (result) => {
      queryClient.setQueryData(["state"], result.state);
      if (result.ok) sfx.buy();
      showToast(result.message);
    },
    onError: () => showToast("Köpet gick inte igenom. Försök igen!"),
  });

  const resetMutation = useMutation({
    mutationFn: () => api.resetProgress({}),
    onSuccess: (result) => {
      queryClient.setQueryData(["state"], result.state);
      setConfirmReset(false);
      showToast("Progress nollställd. Ny gryning i lunden!");
    },
    onError: () => showToast("Kunde inte nollställa."),
  });

  return (
    <main className="flex-1 px-4 pb-safe">
      <div className="mt-2 flex items-center gap-2">
        <button
          type="button"
          aria-label="Tillbaka till kartan"
          onClick={onBack}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-lg font-bold active:scale-95"
        >
          ←
        </button>
        <h2 className="font-display text-2xl font-extrabold">Sagoträdgården</h2>
      </div>

      <div className="relative mt-3 overflow-hidden rounded-[24px] border border-white/15 shadow-xl">
        <div className="aspect-[400/270]">
          <GardenScene owned={data.gardenItems} />
        </div>
      </div>
      <p className="mt-3 text-center text-[15px] text-emerald-100">
        {data.gardenItems.length === 0
          ? "Trädgården väntar på sin första blomma. Klara nivåer för att tjäna kronblad!"
          : data.gardenItems.includes("fe_luma")
            ? "Luma vakar över lunden. Vilken vacker trädgård du har byggt!"
            : "Det blommar igen! Fortsätt bygga — en fe kanske flyttar in snart."}
      </p>

      <ul className="mt-4 space-y-2.5 pb-2">
        {GARDEN_ITEMS.map((item) => {
          const owned = data.gardenItems.includes(item.id);
          const afford = data.petals >= item.price;
          return (
            <li
              key={item.id}
              className={`flex items-center gap-3 rounded-3xl border p-3.5 ${
                owned ? "border-emerald-300/40 bg-emerald-400/12" : "border-white/12 bg-white/6"
              }`}
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-black/25 text-2xl" aria-hidden="true">
                {item.id === "blomsterbadd" && "🌷"}
                {item.id === "rosengang" && "🌹"}
                {item.id === "nackrosor" && "🪷"}
                {item.id === "svamphus" && "🍄"}
                {item.id === "damm" && "💧"}
                {item.id === "fe_luma" && "🧚"}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-lg leading-tight font-extrabold">{item.name}</span>
                <span className="block text-sm text-[var(--dim)]">{item.blurb}</span>
              </span>
              {owned ? (
                <span className="shrink-0 rounded-full bg-emerald-400/25 px-3.5 py-2 font-display font-extrabold text-emerald-100">
                  ✓ I trädgården
                </span>
              ) : (
                <button
                  type="button"
                  disabled={buyMutation.isPending}
                  onClick={() => buyMutation.mutate(item.id)}
                  aria-label={`Köp ${item.name} för ${item.price} kronblad`}
                  className={`flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2.5 font-display font-extrabold transition active:scale-95 ${
                    afford
                      ? "bg-gradient-to-b from-amber-300 to-amber-500 text-amber-950 shadow-[0_4px_0_#92600a]"
                      : "bg-white/12 text-white/60"
                  }`}
                >
                  <PetalIcon className="h-4.5 w-4.5" />
                  {item.price}
                </button>
              )}
            </li>
          );
        })}
      </ul>

      <div className="py-6 text-center">
        {confirmReset ? (
          <div className="rounded-3xl border border-red-300/40 bg-red-500/12 p-4">
            <p className="font-semibold">Nollställa allt? Nivåer, stjärnor, kronblad och trädgård försvinner.</p>
            <div className="mt-3 flex justify-center gap-2">
              <button
                type="button"
                onClick={() => resetMutation.mutate()}
                disabled={resetMutation.isPending}
                className="rounded-full bg-red-500 px-5 py-2.5 font-display font-extrabold text-white active:scale-95"
              >
                Ja, nollställ
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-full bg-white/12 px-5 py-2.5 font-display font-extrabold active:scale-95"
              >
                Avbryt
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="text-sm font-semibold text-white/45 underline underline-offset-4"
          >
            Nollställ progress
          </button>
        )}
      </div>
    </main>
  );
}

function HelpModal({ onClose }: { onClose: () => void }) {
  const rows: { art: React.ReactNode; title: string; text: string }[] = [
    {
      art: <CrystalArt color={1} special="none" />,
      title: "Matcha 3 eller fler",
      text: "Dra eller tryck på två kristaller bredvid varandra för att byta plats. Kaskader ger x2, x3… i poäng!",
    },
    {
      art: <CrystalArt color={3} special="lineH" />,
      title: "Eldfluga (4 i rad)",
      text: "Rensar en hel rad eller kolumn. Dubbeltryck för att släppa lös den — eller matcha den.",
    },
    {
      art: <CrystalArt color={4} special="bomb" />,
      title: "Blomsterbomb (L/T-form)",
      text: "Spränger 3×3 — två gånger! Kombinera specialbitar med varandra för mega-effekter.",
    },
    {
      art: <CrystalArt color={-1} special="rainbow" />,
      title: "Regnbågsfe (5 i rad)",
      text: "Byt den mot en kristall så försvinner alla kristaller i den färgen.",
    },
    {
      art: <ThornArt />,
      title: "Törnbuskar",
      text: "Matcha bredvid dem för att rensa bort dem.",
    },
    {
      art: <FrostArt cracked={false} />,
      title: "Frostad dagg",
      text: "Frusna kristaller kan inte flyttas och behöver två matcher för att tina.",
    },
    {
      art: <FlowerBedArt bloomed />,
      title: "Blomster-rutor",
      text: "Matcha kristaller på de mörka rutorna så blommar blommorna.",
    },
    {
      art: <CrystalArt color={-2} special="key" />,
      title: "Fenyckeln",
      text: "Matcha under nyckeln så faller den ner. Få den till bottenraden!",
    },
  ];
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-4 pb-safe sm:items-center">
      <div
        className="max-h-[86dvh] w-full max-w-sm overflow-y-auto rounded-[26px] border border-white/20 bg-gradient-to-b from-[#17453d] to-[#0d2f2b] p-6 shadow-2xl"
        style={{ animation: "sg-modal-in 320ms cubic-bezier(0.34,1.4,0.64,1)" }}
        role="dialog"
        aria-modal="true"
        aria-label="Så spelar du Sagolunden"
      >
        <h2 className="text-center font-display text-2xl font-extrabold">Så spelar du</h2>
        <ul className="mt-4 space-y-3">
          {rows.map((row) => (
            <li key={row.title} className="flex items-center gap-3">
              <span className="block h-12 w-12 shrink-0">{row.art}</span>
              <span>
                <span className="block font-display font-extrabold">{row.title}</span>
                <span className="block text-sm leading-snug text-emerald-100">{row.text}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-center text-sm text-[var(--dim)]">
          Klara nivåer för att tjäna kronblad och bygga upp sagoträdgården.
        </p>
        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full rounded-full bg-gradient-to-b from-amber-300 to-amber-500 py-3 font-display text-lg font-extrabold text-amber-950 shadow-[0_5px_0_#92600a] transition active:translate-y-1 active:shadow-none"
        >
          Till lunden!
        </button>
      </div>
    </div>
  );
}
