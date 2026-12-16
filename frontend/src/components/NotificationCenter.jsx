import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { Api } from "../api/api";
import { useAuth } from "../contexts/AuthContext";
import "../styles/Notifications.css";

const POLL_INTERVAL_MS = 20000;
const TOAST_DURATION_MS = 6000;

const KIND_META = {
  appointment_booked: { icon: "📅", title: "New appointment", route: "/dashboard" },
  appointment_status: { icon: "🩺", title: "Appointment update", route: "/dashboard" },
  medikit_requested: { icon: "💊", title: "Medi-Kit requested", route: "/my-medi-kit" },
  medikit_provided: { icon: "📦", title: "Medi-Kit provided", route: "/my-medi-kit" },
};

function Toast({ notification, onOpen, onClose }) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const timer = setTimeout(() => closeRef.current(), TOAST_DURATION_MS);
    return () => clearTimeout(timer);
  }, [notification.id]);

  const meta = KIND_META[notification.kind];
  return (
    <div className="notif-toast" role="alert" onClick={onOpen}>
      <span className="notif-icon" aria-hidden="true">
        {meta?.icon || "🔔"}
      </span>
      <div className="notif-toast-body">
        <strong>{meta?.title || "Notification"}</strong>
        <p>{notification.message}</p>
      </div>
      <button
        type="button"
        className="notif-toast-close"
        aria-label="Dismiss notification"
        onClick={(event) => {
          event.stopPropagation();
          onClose();
        }}
      >
        ×
      </button>
    </div>
  );
}

function NotificationSection({ title, items, onOpen }) {
  return (
    <section className="notif-section">
      <h4 className="notif-section-title">{title}</h4>
      <ul className="notif-list">
        {items.map((n) => (
          <li
            key={n.id}
            className={`notif-item${n.is_read ? "" : " unread"}`}
            onClick={() => onOpen(n)}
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
    </section>
  );
}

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
  const navigate = useNavigate();
  const userId = user?.id;
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toasts, setToasts] = useState([]);
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);
  const unreadItems = items.filter((n) => !n.is_read);
  const readItems = items.filter((n) => n.is_read);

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

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const openNotification = (n) => {
    if (!n.is_read) markRead(n.id);
    setOpen(false);
    dismissToast(n.id);
    const route = KIND_META[n.kind]?.route;
    if (route) navigate(route);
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
              <>
                {unreadItems.length > 0 && (
                  <NotificationSection title="New" items={unreadItems} onOpen={openNotification} />
                )}
                {readItems.length > 0 && (
                  <NotificationSection title="Earlier" items={readItems} onOpen={openNotification} />
                )}
              </>
            )}
          </div>
        )}
      </div>

      {toasts.length > 0 &&
        createPortal(
          <div className="notif-toast-stack" aria-live="polite">
            {toasts.map((t) => (
              <Toast
                key={t.id}
                notification={t}
                onOpen={() => openNotification(t)}
                onClose={() => dismissToast(t.id)}
              />
            ))}
          </div>,
          document.body
        )}
    </>
  );
}
