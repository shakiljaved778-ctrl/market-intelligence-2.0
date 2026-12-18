"use client";

import { useEffect } from "react";
import { track, type EventName } from "@/lib/analytics/events";

/** Records one event when shown (first-party, with consent; see lib/analytics/events.ts). */
export function TrackOnView({
  event,
  props,
}: {
  event: EventName;
  props?: Record<string, string>;
}) {
  const key = JSON.stringify(props ?? {});
  useEffect(() => {
    track(event, JSON.parse(key) as Record<string, string>);
  }, [event, key]);
  return null;
}
