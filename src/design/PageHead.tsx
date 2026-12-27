"use client";
/** The top of a page outside the planner: its ground colour, the logo with the sun slider, a title, and a few 3D things. */
import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import type { Toy } from "@/three/toysScene";
import { GroundBar } from "./GroundBar";
import { groundStyle, type Place } from "./places";

export const Toys = dynamic(() => import("@/three/Toys"), { ssr: false });

export function PageHead({ place, title, toys, actions, children }: { place: Place; title?: ReactNode; toys?: Toy[]; actions?: ReactNode; children?: ReactNode }) {
  return (
    <>
    <div aria-hidden className="tinted printed fixed inset-0 -z-10 print:hidden" style={groundStyle(place)} />
    <header className="ground printed relative shrink-0 overflow-hidden border-b-[2.5px] border-edge px-[max(5vw,16px)] pt-5 pb-7" style={groundStyle(place)}>
      {toys && <Toys toys={toys} width={5.8} height={3.4} className="absolute right-[max(3vw,0px)] bottom-0 -z-10 h-[150px] w-[210px] sm:h-[210px] sm:w-[400px]" />}
      <GroundBar>{actions}</GroundBar>
      <div className="grid min-h-[104px] content-end gap-1 pt-6 pr-[170px] sm:min-h-[132px] sm:pr-[400px]">
        {title && <h1 className="a2b-title text-[clamp(32px,5vw,54px)]">{title}</h1>}
        {children}
      </div>
    </header>
    </>
  );
}

/** A page that is only a message: one card on a coloured ground. */
export function PageCard({ place, toys, children }: { place: Place; toys?: Toy[]; children: ReactNode }) {
  return (
    <main className="ground printed relative grid min-h-dvh place-items-center overflow-hidden p-5" style={groundStyle(place)}>
      <div className="grid w-full max-w-md">
        {toys && <Toys toys={toys} width={5.6} height={3.8} className="relative h-[210px] w-full" />}
        <div className="panel grid justify-items-center gap-4 p-6 text-center">{children}</div>
      </div>
    </main>
  );
}
