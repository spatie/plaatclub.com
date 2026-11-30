import { Link, usePage } from '@inertiajs/react';
import { Bell, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { Avatar } from '@/modules/social/Avatar';
import { FriendActions } from '@/modules/social/FriendActions';
import type { Notifications, SocialProps } from '@/modules/social/types';

export function NotificationsPopover() {
    const { notificationCount, csrfToken } = usePage<SocialProps>().props;
    const [result, setResult] = useState<Notifications | null>(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const popover = useRef<HTMLElement>(null);
    const request = useRef(0);

    async function load(url = '/notifications', markAsRead = false) {
        const current = ++request.current;
        setBusy(true);
        setError('');
        try {
            if (markAsRead) {
                const response = await fetch('/notifications/read', {
                    method: 'POST',
                    headers: {
                        Accept: 'application/json',
                        'X-Requested-With': 'XMLHttpRequest',
                        'X-CSRF-TOKEN': csrfToken,
                    },
                });
                if (!response.ok || response.redirected)
                    throw new Error('Unavailable');
            }
            const response = await fetch(url, {
                headers: {
                    Accept: 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                },
                cache: 'no-store',
            });
            if (!response.ok || response.redirected)
                throw new Error('Unavailable');
            const data: Notifications = await response.json();
            if (current === request.current) setResult(data);
        } catch {
            if (current === request.current)
                setError('Notifications couldn’t load.');
        } finally {
            if (current === request.current) setBusy(false);
        }
    }

    useEffect(() => {
        if (new URLSearchParams(window.location.search).has('notifications'))
            popover.current?.showPopover();
        return () => {
            request.current++;
        };
    }, []);

    const count = result?.unreadCount ?? notificationCount;
    return (
        <>
            <button
                type="button"
                className="notifications-trigger"
                popoverTarget="notifications-popover"
                aria-label={
                    count ? `Notifications (${count} unread)` : 'Notifications'
                }
            >
                <Bell size={19} aria-hidden="true" />
                <span
                    className="notification-count"
                    hidden={!count}
                    aria-hidden="true"
                >
                    {count > 99 ? '99+' : count}
                </span>
            </button>
            <section
                ref={popover}
                id="notifications-popover"
                className="notifications-popover"
                popover="auto"
                aria-labelledby="notifications-title"
                onToggle={(event) => {
                    if (event.newState === 'open') void load();
                }}
            >
                <header className="notifications-heading">
                    <h2 id="notifications-title">Notifications</h2>
                    <div className="notifications-heading-actions">
                        {result && count > 0 && (
                            <button
                                type="button"
                                className="text-button"
                                disabled={busy}
                                onClick={() =>
                                    void load('/notifications', true)
                                }
                            >
                                Mark all as read
                            </button>
                        )}
                        <button
                            type="button"
                            className="notifications-close"
                            popoverTarget="notifications-popover"
                            popoverTargetAction="hide"
                            aria-label="Close notifications"
                        >
                            <X size={18} aria-hidden="true" />
                        </button>
                    </div>
                </header>
                <div
                    className="notifications-content"
                    aria-live="polite"
                    aria-busy={busy}
                >
                    {error && (
                        <div className="notifications-empty" role="alert">
                            <strong>{error}</strong>
                            <p>Check your connection and try again.</p>
                            <button
                                type="button"
                                className="button"
                                disabled={busy}
                                onClick={() => void load()}
                            >
                                Try again
                            </button>
                        </div>
                    )}
                    {!result && !error && (
                        <div role="status" aria-label="Loading notifications">
                            {[0, 1, 2].map((row) => (
                                <div
                                    className="notification-skeleton"
                                    key={row}
                                    aria-hidden="true"
                                >
                                    <span className="notification-skeleton-avatar" />
                                    <span className="notification-skeleton-copy">
                                        <span />
                                        <span />
                                    </span>
                                    <span className="notification-skeleton-time" />
                                </div>
                            ))}
                        </div>
                    )}
                    {result && !error && (
                        <>
                            {!result.notifications.data.length && (
                                <div className="notifications-empty">
                                    <strong>All quiet for now.</strong>
                                    <p>
                                        Friend requests, appreciations, and
                                        comments will arrive here.
                                    </p>
                                </div>
                            )}
                            {result.notifications.data.map((notification) => (
                                <article
                                    className={`notification-item ${notification.unread ? 'unread' : 'read'}`}
                                    key={notification.id}
                                >
                                    <Link
                                        href={notification.url}
                                        onClick={() =>
                                            popover.current?.hidePopover()
                                        }
                                    >
                                        {notification.record ? (
                                            <img
                                                src={notification.record.cover}
                                                alt=""
                                                width="48"
                                                height="48"
                                                loading="lazy"
                                            />
                                        ) : (
                                            <Avatar
                                                className="notification-avatar"
                                                person={notification.actor}
                                            />
                                        )}
                                        <span className="notification-copy">
                                            <span>
                                                <strong>
                                                    {notification.actor.name}
                                                </strong>{' '}
                                                {notification.text}
                                            </span>
                                            {notification.record && (
                                                <span className="muted">
                                                    {notification.record.title}{' '}
                                                    ·{' '}
                                                    {notification.record.artist}
                                                </span>
                                            )}
                                        </span>
                                        <span className="notification-time">
                                            <time
                                                dateTime={
                                                    notification.createdAt
                                                }
                                            >
                                                {notification.timeAgo}
                                            </time>
                                            <span
                                                className="notification-dot"
                                                aria-label={
                                                    notification.unread
                                                        ? 'Unread'
                                                        : undefined
                                                }
                                                aria-hidden={
                                                    !notification.unread
                                                }
                                            />
                                        </span>
                                    </Link>
                                    {notification.canRespond && (
                                        <div className="notification-actions">
                                            <FriendActions
                                                personId={
                                                    notification.actor.publicId
                                                }
                                                actions={[
                                                    {
                                                        value: 'accept',
                                                        label: 'Accept',
                                                    },
                                                    {
                                                        value: 'decline',
                                                        label: 'Decline',
                                                    },
                                                ]}
                                                onSuccess={() => void load()}
                                            />
                                        </div>
                                    )}
                                </article>
                            ))}
                            {(result.notifications.prev_page_url ||
                                result.notifications.next_page_url) && (
                                <nav
                                    className="notification-pagination"
                                    aria-label="Notification pagination"
                                >
                                    {[
                                        result.notifications.prev_page_url,
                                        result.notifications.next_page_url,
                                    ].map(
                                        (url, index) =>
                                            url && (
                                                <button
                                                    key={url}
                                                    className="text-button"
                                                    disabled={busy}
                                                    onClick={() =>
                                                        void load(url)
                                                    }
                                                >
                                                    {index
                                                        ? 'Next'
                                                        : 'Previous'}
                                                </button>
                                            ),
                                    )}
                                </nav>
                            )}
                        </>
                    )}
                </div>
            </section>
        </>
    );
}
