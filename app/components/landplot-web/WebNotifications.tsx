"use client";

import { useEffect, useMemo, useState } from "react";
import { Icon } from "@iconify/react";
import {
  announcementAccent,
  fetchAnnouncements,
  loadStoredAnnouncements,
  mergeAnnouncements,
  persistAnnouncements,
  rememberDeletedAnnouncement,
  type WebAnnouncement,
} from "@/lib/landplot-web/announcements";

const ink = "#1F4E5F";

function linkedBody(text: string) {
  const parts = text.split(/(https?:\/\/[^\s]+|www\.[^\s]+)/gi);
  return parts.map((part, index) => {
    if (/^(https?:\/\/|www\.)/i.test(part)) {
      const href = part.startsWith("http") ? part : `https://${part}`;
      return (
        <a
          key={`${part}-${index}`}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="underline"
        >
          {part}
        </a>
      );
    }
    return <span key={`${part}-${index}`}>{part}</span>;
  });
}

type Props = {
  open: boolean;
  onClose: () => void;
  onUnreadChange?: (count: number) => void;
};

export default function WebNotifications({
  open,
  onClose,
  onUnreadChange,
}: Props) {
  const [items, setItems] = useState<WebAnnouncement[]>([]);
  const [filter, setFilter] = useState("All");
  const [active, setActive] = useState<WebAnnouncement | null>(null);
  const [popup, setPopup] = useState<WebAnnouncement | null>(null);

  const unread = items.filter((item) => !item.read).length;

  useEffect(() => {
    onUnreadChange?.(unread);
  }, [unread, onUnreadChange]);

  useEffect(() => {
    let cancelled = false;
    const stored = loadStoredAnnouncements();
    setItems(stored);
    const shortcutCoach =
      typeof window !== "undefined" &&
      (new URLSearchParams(window.location.search).get("shortcut") === "1" ||
        new URLSearchParams(window.location.search).get("install") === "1");
    const newestUnread = stored.find((item) => !item.read);
    if (newestUnread && !shortcutCoach) setPopup(newestUnread);

    const pull = async () => {
      try {
        const incoming = await fetchAnnouncements();
        if (cancelled) return;
        setItems((prev) => {
          const merged = mergeAnnouncements(prev.length ? prev : stored, incoming);
          persistAnnouncements(merged);
          return merged;
        });
      } catch {
        /* offline — keep the stored inbox */
      }
    };
    void pull();
    const timer = window.setInterval(() => void pull(), 5 * 60 * 1000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (popup || open) return;
    const newestUnread = items.find((item) => !item.read);
    if (newestUnread) setPopup(newestUnread);
  }, [items, popup, open]);

  const types = useMemo(
    () => [...new Set(items.map((item) => item.type))].sort(),
    [items],
  );
  const visible =
    filter === "All" ? items : items.filter((item) => item.type === filter);

  const markRead = (id: string) => {
    setItems((prev) => {
      const next = prev.map((item) =>
        item.id === id ? { ...item, read: true } : item,
      );
      persistAnnouncements(next);
      return next;
    });
  };

  const remove = (id: string) => {
    rememberDeletedAnnouncement(id);
    setItems((prev) => {
      const next = prev.filter((item) => item.id !== id);
      persistAnnouncements(next);
      return next;
    });
    if (active?.id === id) setActive(null);
  };

  const card = (item: WebAnnouncement, onOpen?: () => void) => {
    const accent = announcementAccent(item.type);
    return (
      <button
        type="button"
        onClick={onOpen}
        className="w-full text-left rounded-2xl border bg-white p-4"
        style={{ borderColor: `${accent}55`, borderLeft: `6px solid ${accent}` }}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className="text-[11px] font-bold px-2 py-0.5 rounded-full"
            style={{ background: `${accent}22`, color: accent }}
          >
            {item.type}
          </span>
          {!item.read ? (
            <span className="w-2 h-2 rounded-full bg-[#1F8A4C]" aria-label="Unread" />
          ) : null}
        </div>
        <p className="mt-2 font-bold text-[15px]">{item.title}</p>
        <p className="mt-1 text-[13px] leading-relaxed whitespace-pre-line">
          {linkedBody(item.body)}
        </p>
      </button>
    );
  };

  return (
    <>
      {popup && !open ? (
        <div className="fixed inset-0 z-[10040] bg-black/45 flex items-center justify-center p-4">
          <div className="w-full max-w-md space-y-3">
            {card(popup)}
            <button
              type="button"
              className="w-full h-11 rounded-xl text-white text-[13px] font-semibold"
              style={{ background: ink }}
              onClick={() => {
                markRead(popup.id);
                setPopup(null);
              }}
            >
              Close
            </button>
          </div>
        </div>
      ) : null}

      {open ? (
        <div className="fixed inset-0 z-[10045] bg-[#F7F5F2] flex flex-col">
          <header
            className="px-4 py-3 text-white flex items-center justify-between"
            style={{ background: ink }}
          >
            <h2 className="text-[18px] font-black uppercase">Notifications</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="text-white"
            >
              <Icon icon="mdi:close" className="w-6 h-6" />
            </button>
          </header>
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {items.length === 0 ? (
              <p className="text-center text-[14px] opacity-70 pt-10">
                No notifications yet.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  {["All", ...types].map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setFilter(type)}
                      className="h-8 px-3 rounded-full text-[12px] border"
                      style={{
                        borderColor: ink,
                        background: filter === type ? `${ink}18` : "#fff",
                      }}
                    >
                      {type}
                    </button>
                  ))}
                </div>
                {visible.map((item) => (
                  <div key={item.id} className="space-y-2">
                    {card(item, () => {
                      setActive(item);
                      markRead(item.id);
                    })}
                    <button
                      type="button"
                      className="text-[12px] opacity-70"
                      onClick={() => remove(item.id)}
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      ) : null}

      {active ? (
        <div className="fixed inset-0 z-[10050] bg-black/45 flex items-center justify-center p-4">
          <div className="w-full max-w-md space-y-3">
            {card(active)}
            <button
              type="button"
              className="w-full h-11 rounded-xl text-white text-[13px] font-semibold"
              style={{ background: ink }}
              onClick={() => setActive(null)}
            >
              Close
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
