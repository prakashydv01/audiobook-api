import type { Types } from "mongoose";
import { PushDevice } from "@/models/PushDevice";

const ENDPOINT = "https://exp.host/--/api/v2/push/send";
export const TOKEN_PATTERN = /^(Expo|Exponent)PushToken\[[\w-]+\]$/;

type Message = { title: string; body: string; data?: Record<string, string> };

/**
 * Sends one notification to every registered phone through Expo's free push service.
 * Never throws: a failed notification must not break publishing a book.
 */
export async function sendToEveryone(message: Message) {
  try {
    const dead: string[] = [];
    let sent = 0;
    let lastId: Types.ObjectId | null = null;

    for (;;) {
      const devices: { _id: Types.ObjectId; token: string }[] = await PushDevice.find(lastId ? { _id: { $gt: lastId } } : {})
        .sort({ _id: 1 })
        .limit(100)
        .lean();
      if (!devices.length) break;
      lastId = devices[devices.length - 1]._id;

      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify(
          devices.map((d) => ({
            to: d.token,
            title: message.title,
            body: message.body,
            data: message.data,
            sound: "default",
            channelId: "releases",
            priority: "high",
          }))
        ),
      });
      if (!res.ok) {
        console.error("Push send failed", res.status, await res.text().catch(() => ""));
        continue;
      }
      const { data } = (await res.json()) as {
        data?: { status: string; details?: { error?: string } }[];
      };
      data?.forEach((ticket, i) => {
        if (ticket.status === "ok") sent++;
        else if (ticket.details?.error === "DeviceNotRegistered") dead.push(devices[i].token);
      });
    }

    // Phones that uninstalled the app: stop sending to them.
    if (dead.length) await PushDevice.deleteMany({ token: { $in: dead } });
    return sent;
  } catch (error) {
    console.error("Push error", error);
    return 0;
  }
}

export const notifyNewBook = (book: { id: string; title: string; author: string }) =>
  sendToEveryone({ title: "New audiobook", body: `${book.title} · ${book.author}`, data: { bookId: book.id } });

export const notifyNewChapters = (book: { id: string; title: string }, titles: string[]) =>
  sendToEveryone({
    title: titles.length === 1 ? `New chapter in ${book.title}` : `${titles.length} new chapters in ${book.title}`,
    body: titles.length === 1 ? titles[0] : titles.slice(0, 3).join(" · "),
    data: { bookId: book.id },
  });