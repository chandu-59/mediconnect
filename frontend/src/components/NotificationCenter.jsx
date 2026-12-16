import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Api } from "../api/api";
import { useAuth } from "../contexts/AuthContext";
import "../styles/Notifications.css";

const POLL_INTERVAL_MS = 20000;

const KIND_META = {
  appointment_booked: { icon: "📅", title: "New appointment" },
  appointment_status: { icon: "🩺", title: "Appointment update" },
  medikit_requested: { icon: "💊", title: "Medi-Kit requested" },
  medikit_provided: { icon: "📦", title: "Medi-Kit provided" },
};

// Highest notification id already seen per user. Kept at module level so that
// navigating between pages (which remounts Layout) does not re-toast old items.
const seenIdByUser = new Map();

function formatTime(value) {
  return new Date(value).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function NotificationCenter() {
  const { user } = useAuth();
  const userId = user?.id;
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toasts, setToasts] = useState([]);
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);

  const refresh = useCallback(async () => {
    if (!userId) return;
    let data;
    try {
      data = await Api.listNotifications();
    } catch {
      return;
    }
    const list = data.notifications || [];
    const newestId = list.reduce((max, n) => Math.max(max, n.id), 0);
    setItems(list);
    setUnreadCount(data.unread_count || 0);

    if (!seenIdByUser.has(userId)) {
      seenIdByUser.set(userId, newestId);
      return;
    }
    const seenId = seenIdByUser.get(userId);
    if (newestId > seenId) {
      seenIdByUser.set(userId, newestId);
      const fresh = list.filter((n) => n.id > seenId);
      setToasts((prev) => [
        ...prev,
        ...fresh.filter((n) => !prev.some((t) => t.id === n.id)),
      ]);
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) return undefined;
    refresh();
    const timer = setInterval(refresh, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [userId, refresh]);

  useEffect(() => {
    if (!open) return undefined;
    const handleClick = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  const markRead = async (id) => {
    try {
      await Api.markNotificationRead(id);
    } finally {
      refresh();
    }
  };

  const dismissToast = (id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    markRead(id);
  };

  const markAllRead = async () => {
    try {
      await Api.markAllNotificationsRead();
    } finally {
      refresh();
    }
  };

  if (!userId) return null;

  return (
    <>
      <div className="notif-wrapper" ref={wrapperRef}>
        <button
          type="button"
          className="notif-bell"
          aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          🔔
          {unreadCount > 0 && (
            <span className="notif-badge">{unreadCount > 9 ? "9+" : unreadCount}</span>
          )}
        </button>

        {open && (
          <div className="notif-panel" role="dialog" aria-label="Notifications">
            <div className="notif-panel-header">
              <strong>Notifications</strong>
              {unreadCount > 0 && (
                <button type="button" className="notif-link-btn" onClick={markAllRead}>
                  Mark all read
                </button>
              )}
            </div>
            {items.length === 0 ? (
              <p className="notif-empty">You're all caught up.</p>
            ) : (
              <ul className="notif-list">
                {items.map((n) => (
                  <li
                    key={n.id}
                    className={`notif-item${n.is_read ? "" : " unread"}`}
                    onClick={() => !n.is_read && markRead(n.id)}
                  >
                    <span className="notif-icon" aria-hidden="true">
                      {KIND_META[n.kind]?.icon || "🔔"}
                    </span>
                    <div className="notif-item-body">
                      <p>{n.message}</p>
                      <time dateTime={n.created_at}>{formatTime(n.created_at)}</time>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {toasts.length > 0 &&
        createPortal(
          <div className="notif-toast-stack" aria-live="polite">
            {toasts.map((t) => (
              <div key={t.id} className="notif-toast" role="alert">
                <span className="notif-icon" aria-hidden="true">
                  {KIND_META[t.kind]?.icon || "🔔"}
                </span>
                <div className="notif-toast-body">
                  <strong>{KIND_META[t.kind]?.title || "Notification"}</strong>
                  <p>{t.message}</p>
                </div>
                <button
                  type="button"
                  className="notif-toast-close"
                  aria-label="Dismiss notification"
                  onClick={() => dismissToast(t.id)}
                >
                  ×
                </button>
              </div>
            ))}
          </div>,
          document.body
        )}
    </>
  );
}
