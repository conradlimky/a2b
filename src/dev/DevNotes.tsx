"use client";
import { useEffect } from "react";

/** Loads the note tool in development; the release build drops the import altogether. */
export function DevNotes() {
  useEffect(() => {
    if (process.env.NODE_ENV === "development") void import("./notes");
  }, []);
  return null;
}
