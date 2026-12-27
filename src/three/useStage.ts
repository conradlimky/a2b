"use client";
/** Mounts a Stage in a box and builds a scene on it; `failed` = no WebGL (or models didn't load). */
import { useEffect, useRef, useState, type RefObject } from "react";
import { useSun } from "@/design/sun-store";
import { hasGraphics, Stage } from "./stage";

/** Builds the scene; may return a clean-up. `alive()` turns false once the box is gone. */
export type Build<S> = (stage: Stage, alive: () => boolean) => Promise<{ scene: S; dispose?: () => void }>;

export function useStage<S>(box: RefObject<HTMLElement | null>, build: Build<S>, key = ""): { stage: Stage | null; scene: S | null; failed: boolean } {
  const [state, setState] = useState<{ stage: Stage | null; scene: S | null; failed: boolean }>({ stage: null, scene: null, failed: false });
  const { altitude } = useSun();
  const sun = useRef(altitude);
  useEffect(() => {
    if (!box.current) return;
    let live = true;
    let stage: Stage | undefined;
    let end: (() => void) | undefined;
    const fail = () => live && setState({ stage: null, scene: null, failed: true });
    const start = () => {
      if (!live || !box.current) return;
      let s: Stage;
      try {
        s = stage = new Stage(box.current);
      } catch {
        return fail();
      }
      s.setSun(sun.current);
      build(s, () => live).then(
        ({ scene, dispose }) => {
          if (!live) return dispose?.();
          end = dispose;
          setState({ stage: s, scene, failed: false });
          s.wake();
        },
        (e) => {
          console.warn("3D scene unavailable:", e);
          fail();
        },
      );
    };
    // starting a scene holds the page for about 0.1 s: let the section it belongs to appear first
    if (hasGraphics()) requestAnimationFrame(() => setTimeout(start));
    else queueMicrotask(fail);
    return () => {
      live = false;
      end?.();
      stage?.dispose();
      setState({ stage: null, scene: null, failed: false });
    };
    // built once per key; later changes go through the scene's own methods
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => {
    sun.current = altitude;
    state.stage?.setSun(altitude);
  }, [altitude, state.stage]);
  return state;
}
