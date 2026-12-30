"use client";
import { RecordHistory } from "../audit/RecordHistory";
import type { Channel, NotificationEvent } from "./notifications";

export const ChannelHistory = ({ record: { id } }: { record: Channel }) => (
  <RecordHistory targetType="notification_channel" targetId={id} />
);

/** Since when an event is off, and by whom, is here too. */
export const EventHistory = ({ record: { key } }: { record: NotificationEvent }) => (
  <RecordHistory targetType="notification_event" targetId={key} />
);
