"use client";
/** Decoration: a few 3D things (toysScene). Nothing at all without a graphics chip. */
import { useRef } from "react";
import { cn } from "@/lib/utils";
import { useStage } from "./useStage";
import { buildToys, type Toy } from "./toysScene";

/** `width` × `height` = how much of the scene must fit, in tenths of a metre */
export default function Toys({ toys, width, height, className }: { toys: Toy[]; width: number; height: number; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const { scene } = useStage(box, buildToys(toys, width, height));
  return <div ref={box} aria-hidden className={cn("print:hidden", className)} onPointerMove={(e) => e.pointerType === "mouse" && scene?.touch(e)} onClick={(e) => scene?.touch(e)} />;
}
