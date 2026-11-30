import { Link, router, usePoll } from '@inertiajs/react';
import { Check } from 'lucide-react';
import { useState } from 'react';

import type { SocialProps, Viewer } from '@/modules/social/types';

export function ImportStatus({ user }: { user: Viewer }) {
    const [pending, setPending] = useState(false);
    const [requested, setRequested] = useState(false);
    usePoll(5000, {
        only: ['auth', 'collectionCount', 'importRecords'],
        onSuccess: (page) => {
            const current = (page.props.auth as SocialProps['auth']).user;
            if (!current?.syncStatus?.startsWith('Sync failed'))
                setRequested(false);
            if (current?.importedAt) router.visit(current.profileUrl);
        },
    });
    const failed = user.syncStatus?.startsWith('Sync failed');
    const retrying = user.syncStatus?.startsWith('Retrying automatically');
    return (
        <div
            className={`import-status ${failed ? 'import-failed' : ''}`}
            role="status"
        >
            <span className="import-label">
                <span className="import-record" aria-hidden="true" />
                <strong>
                    {requested
                        ? 'Waiting to resume'
                        : failed
                          ? 'Import paused'
                          : retrying
                            ? 'Retrying automatically'
                            : 'Still importing'}
                </strong>
            </span>
            <div className="import-progress">
                {user.syncTotal !== null && user.syncTotal > 0 && (
                    <progress
                        value={user.collectionCount}
                        max={user.syncTotal}
                        aria-label="Collection import progress"
                    />
                )}
                <span className="import-count">
                    {user.collectionCount.toLocaleString('en-GB')}
                    {user.syncTotal !== null &&
                        ` of ${user.syncTotal.toLocaleString('en-GB')}`}{' '}
                    {(user.syncTotal ?? user.collectionCount) === 1
                        ? 'record'
                        : 'records'}{' '}
                    imported
                </span>
            </div>
            {failed && (
                <div className="import-message">
                    <p>
                        The import stopped before it could finish. Your imported
                        records are safe. Reconnect Discogs if access was
                        revoked, then retry the import.
                    </p>
                    {user.lastSyncedAt && (
                        <p className="muted">
                            Last successful sync:{' '}
                            <time dateTime={user.lastSyncedAt}>
                                {new Intl.DateTimeFormat('en-GB', {
                                    day: 'numeric',
                                    month: 'short',
                                    year: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                }).format(new Date(user.lastSyncedAt))}
                            </time>
                        </p>
                    )}
                </div>
            )}
            {requested ? (
                <span className="import-confirmation">
                    <Check size={15} aria-hidden="true" />
                    Retry requested
                </span>
            ) : (
                failed && (
                    <div className="import-actions">
                        <button
                            type="button"
                            className="button"
                            disabled={pending}
                            onClick={() => {
                                setPending(true);
                                router.post(
                                    '/discogs/sync',
                                    {},
                                    {
                                        preserveScroll: true,
                                        onSuccess: () => setRequested(true),
                                        onFinish: () => setPending(false),
                                    },
                                );
                            }}
                        >
                            {pending ? 'Requesting…' : 'Retry import'}
                        </button>
                        <Link href="/settings#discogs">
                            Manage Discogs connection
                        </Link>
                    </div>
                )
            )}
        </div>
    );
}
