"use client";
/** Mounts a Stage in a box and builds a scene on it; `failed` = no WebGL (or models didn't load). */
import { useEffect, useRef, useState, type RefObject } from "react";
import { useSun } from "@/design/sun-store";
import { Stage } from "./stage";

/** Builds the scene; may return a clean-up. `alive()` turns false once the box is gone. */
export type Build<S> = (stage: Stage, alive: () => boolean) => Promise<{ scene: S; dispose?: () => void }>;

export function useStage<S>(box: RefObject<HTMLElement | null>, build: Build<S>, key = ""): { stage: Stage | null; scene: S | null; failed: boolean } {
  const [state, setState] = useState<{ stage: Stage | null; scene: S | null; failed: boolean }>({ stage: null, scene: null, failed: false });
  const { altitude } = useSun();
  const sun = useRef(altitude);
  useEffect(() => {
    if (!box.current) return;
    let live = true;
    let stage: Stage;
    let end: (() => void) | undefined;
    try {
      stage = new Stage(box.current);
    } catch {
      queueMicrotask(() => live && setState({ stage: null, scene: null, failed: true }));
      return () => void (live = false);
    }
    stage.setSun(sun.current);
    build(stage, () => live).then(
      ({ scene, dispose }) => {
        if (!live) return dispose?.();
        end = dispose;
        setState({ stage, scene, failed: false });
        stage.wake();
      },
      (e) => {
        console.warn("3D scene unavailable:", e);
        if (live) setState({ stage: null, scene: null, failed: true });
      },
    );
    return () => {
      live = false;
      end?.();
      stage.dispose();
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
