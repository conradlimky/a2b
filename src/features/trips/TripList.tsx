"use client";
/**
 * Home (D98): a baggage belt with one suitcase per trip. The cards are an ordinary row that scrolls
 * sideways; the 3D belt behind follows it, so touch, wheel, keyboard and screen readers just work.
 */
import { Compass, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { auth } from "@/data";
import { useTrips } from "@/data/hooks";
import { GroundBar } from "@/design/GroundBar";
import { BELT, caseGround, groundStyle } from "@/design/places";
import type { TripSummary } from "@/domain/types";
import { UserMenu } from "@/features/account/UserMenu";
import { buildBelt, type BeltScene } from "@/features/belt/beltScene";
import { Hall } from "@/features/belt/Hall";
import { tripCode } from "@/features/belt/tag";
import { NewTripDialog } from "@/features/new-trip/NewTripDialog";
import { NotificationBell } from "@/features/notifications/Bell";
import { useSavedTrips } from "@/features/offline/useSavedTrips";
import { usePlannerUi } from "@/features/planner/ui-store";
import { fmtDateRange } from "@/lib/format";
import { useStage } from "@/three/useStage";
import { OpenTripFile } from "./OpenTripFile";
import { TripCard } from "./TripCard";

const NONE: TripSummary[] = [];

export function TripList() {
  const t = useTranslations("home");
  const router = useRouter();
  const { data = NONE, isPending } = useTrips();
  const { data: saved } = useSavedTrips();
  const box = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLUListElement>(null);
  const hall = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const [going, setGoing] = useState<string | null>(null);
  const { scene, failed } = useStage<BeltScene>(box, buildBelt);

  /** the case centres and the foot of the belt, read from the cards */
  const follow = useCallback(() => {
    const ul = row.current;
    if (!ul) return;
    const items = [...ul.children] as HTMLElement[];
    const card = items[0]?.querySelector<HTMLElement>("[data-foot]");
    const top = box.current!.getBoundingClientRect().top;
    const foot = card ? card.getBoundingClientRect().top - top : ul.clientHeight * 0.7;
    hall.current?.style.setProperty("--foot", `${foot}px`);
    if (!scene) return;
    const wide = items[0]?.offsetWidth ?? 300;
    // the cases stand below the title, however short the screen
    const under = title.current!.getBoundingClientRect().bottom - top;
    scene.place(items.map((li) => li.offsetLeft + li.offsetWidth / 2 - ul.scrollLeft), Math.min(wide / 6.1, (foot - under) / 8.6), foot - 34);
  }, [scene]);

  useLayoutEffect(() => {
    if (!scene) return;
    scene.setTrips(data.map((x) => ({ id: x.id, code: tripCode(x), when: x.startDate ? fmtDateRange(x.startDate, x.endDate) : t("undated") })));
    follow();
  }, [scene, data, follow, t]);
  useEffect(() => {
    const ro = new ResizeObserver(follow);
    if (row.current) ro.observe(row.current);
    return () => ro.disconnect();
  }, [follow]);

  // a trip opens as its case only from the belt; links and new trips go straight to the plan
  useEffect(() => usePlannerUi.setState({ caseOpen: false }), []);
  // Next keeps this page, hidden, behind the trip: put the cards back for when it's shown again
  useEffect(() => () => setGoing(null), []);

  const open = (trip: TripSummary) => {
    usePlannerUi.setState({ caseOpen: true });
    if (!scene) return false;
    setGoing(trip.id);
    void scene.take(trip.id).then(() => router.push(`/trips/${trip.id}`));
    return true;
  };

  return (
    <div className="ground relative isolate flex min-h-dvh flex-col overflow-hidden transition-[background-color] duration-500" style={groundStyle(going ? caseGround(going) : BELT)}>
      <header className="relative z-20 px-[max(4vw,16px)] pt-4">
        <GroundBar home size={48}>
          <NewTripDialog
            trigger={
              <Button className="h-11 px-3 text-[15px] sm:px-4">
                <Plus /> <span className="max-sm:sr-only">{t("newTrip")}</span>
              </Button>
            }
          />
          <NotificationBell />
          <UserMenu />
        </GroundBar>
      </header>
      <main className="relative flex min-h-[540px] flex-1 flex-col">
        <Hall ref={hall} gone={!!going} />
        <h2 ref={title} className="a2b-title pointer-events-none relative w-fit px-[max(4vw,16px)] pt-3 text-[clamp(58px,min(13.4vw,17vh),210px)] leading-[0.86] font-extrabold tracking-[-0.05em] select-none">{t("yourTrips")}</h2>
        <div ref={box} aria-hidden className="absolute inset-x-0 -top-20 bottom-0 z-0" data-belt={scene ? "ready" : failed ? "plain" : "loading"} />
        <ul
          ref={row}
          onScroll={follow}
          className={`absolute inset-x-0 -top-20 bottom-0 z-10 flex snap-x snap-proximity items-stretch gap-4 overflow-x-auto overflow-y-hidden px-[max(4vw,16px)] pt-20 pb-20 transition-opacity [scrollbar-width:none] before:m-auto after:m-auto ${going ? "opacity-0" : ""}`}
          data-trips
        >
          {data.map((trip) => (
            <li key={trip.id} className="w-[min(74vw,320px)] shrink-0 snap-center">
              <TripCard trip={trip} savedAt={saved?.get(trip.id)} plain={failed} onOpen={() => open(trip)} onHover={(on) => scene?.hover(on ? trip.id : null)} />
            </li>
          ))}
          {!isPending && (
            <li className="flex w-[min(74vw,300px)] shrink-0 snap-center flex-col justify-end" data-empty-trips={data.length === 0 ? "" : undefined}>
              <div className="panel grid gap-2.5 p-4 text-left" data-foot={data.length === 0 ? "" : undefined}>
                {data.length === 0 && (
                  <>
                    <h3 className="a2b-title text-[22px]">{t("emptyTitle")}</h3>
                    <p className="text-[14px]">{t("empty")}</p>
                  </>
                )}
                <NewTripDialog
                  trigger={
                    <Button variant={data.length ? "outline" : "default"} className="h-12 w-full text-[16px]">
                      <Plus /> {t("addCase")}
                    </Button>
                  }
                />
              </div>
            </li>
          )}
        </ul>
        <div className="absolute inset-x-0 bottom-0 z-20 flex flex-wrap items-center justify-between gap-x-4 px-[max(4vw,16px)] pb-3">
          <Link href="/explore" className="inline-flex min-h-11 items-center gap-1.5 text-[16px] font-bold underline-offset-4 hover:underline">
            <Compass aria-hidden className="size-5" /> {t("explore")}
          </Link>
          {auth().kind === "fixture" && (
            <>
              <OpenTripFile />
              <p className="text-[13px]">{t("demoData")}</p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
