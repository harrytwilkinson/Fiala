import { useState } from "react";
import { href } from "../lib/router";
import { retryUnsaved, useUnsaved } from "../lib/store";

/** Shown over every screen while a change exists only in memory, because the device refused to store it. */
export function SaveProblem() {
  const unsaved = useUnsaved();
  const [tried, setTried] = useState(false);
  if (!unsaved) return null;
  return (
    <div className="save-problem" role="alert">
      <p>
        <strong>Your last change isn't saved.</strong> {tried ? "Still no luck. " : ""}This device may be out of space, or blocking storage. Keep Fiala open,
        free up some space, then try again.
      </p>
      <div>
        <button type="button" className="pusher on" onClick={() => setTried(!retryUnsaved())}>
          Try again
        </button>
        <a className="pusher" href={href("backup")}>
          Save a backup file
        </a>
      </div>
    </div>
  );
}
