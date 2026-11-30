import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { Check } from 'lucide-react';

import { CollectionSharing } from '@/modules/social/CollectionSharing';
import { DiscogsConnectButton } from '@/modules/social/DiscogsConnectButton';
import { FieldError } from '@/modules/social/FieldError';
import { ImportStatus } from '@/modules/social/ImportStatus';
import { SocialSwitch } from '@/modules/social/SocialSwitch';
import type { SocialProps } from '@/modules/social/types';
import '../../../css/account-editorial.css';

export function SettingsPage() {
    const { auth, csrfToken, googleEnabled, flash } =
        usePage<SocialProps>().props;
    const user = auth.user!;
    const form = useForm({
        name: user.name,
        handle: user.handle,
        comments_enabled: user.commentsEnabled,
        digest_enabled: user.digestEnabled,
    });
    const connection = useForm({});
    return (
        <>
            <Head title="Your preferences" />
            {Object.keys(form.errors).length > 0 && (
                <div className="settings-error-summary" role="alert">
                    Your preferences weren’t saved.{' '}
                    {form.errors.name && (
                        <a href="#name">Check your display name.</a>
                    )}{' '}
                    {form.errors.handle && (
                        <a href="#handle">Check your username.</a>
                    )}
                </div>
            )}
            <div className="page-heading">
                <h1>Settings</h1>
            </div>
            <div
                className="settings-layout"
                data-preferences-saved={
                    flash.status === 'Your preferences have been saved.'
                }
            >
                <section className="panel settings-sheet">
                    <h2>Profile & privacy</h2>
                    <form
                        className="stack"
                        onSubmit={(event) => {
                            event.preventDefault();
                            form.transform((data) => ({
                                ...data,
                                visibility: user.visibility,
                            }));
                            form.patch('/settings');
                        }}
                    >
                        <label htmlFor="name">
                            Display name
                            <input
                                id="name"
                                name="name"
                                autoComplete="name"
                                required
                                maxLength={80}
                                value={form.data.name}
                                onChange={(event) =>
                                    form.setData('name', event.target.value)
                                }
                                aria-invalid={Boolean(form.errors.name)}
                                aria-describedby={
                                    form.errors.name ? 'name-error' : undefined
                                }
                            />
                        </label>
                        <FieldError
                            id="name-error"
                            message={form.errors.name}
                        />
                        <label htmlFor="handle">
                            Username
                            <input
                                id="handle"
                                name="handle"
                                autoComplete="username"
                                autoCapitalize="none"
                                spellCheck={false}
                                aria-invalid={Boolean(form.errors.handle)}
                                aria-describedby={
                                    form.errors.handle
                                        ? 'handle-help handle-error'
                                        : 'handle-help'
                                }
                                value={form.data.handle}
                                onChange={(event) =>
                                    form.setData('handle', event.target.value)
                                }
                                pattern="[a-zA-Z0-9_]{3,30}"
                                minLength={3}
                                maxLength={30}
                                required
                            />
                            <FieldError
                                id="handle-error"
                                message={form.errors.handle}
                            />
                            <small id="handle-help">
                                3–30 letters, numbers or underscores. Changing
                                this also changes your profile link.
                            </small>
                        </label>
                        <SocialSwitch
                            checked={form.data.comments_enabled}
                            label="Allow comments on my records"
                            name="comments_enabled"
                            onChange={(checked) =>
                                form.setData('comments_enabled', checked)
                            }
                        />
                        <div className="settings-digest">
                            <SocialSwitch
                                checked={form.data.digest_enabled}
                                label="Once a week, email me what my friends have added"
                                name="digest_enabled"
                                onChange={(checked) =>
                                    form.setData('digest_enabled', checked)
                                }
                            />
                            <Link href="/about/weekly-email">
                                Preview the weekly email ↗
                            </Link>
                        </div>
                        <div className="settings-save">
                            <button
                                className="button"
                                disabled={form.processing}
                            >
                                {form.processing
                                    ? 'Saving…'
                                    : 'Save preferences'}
                            </button>
                            {(form.recentlySuccessful ||
                                flash.status ===
                                    'Your preferences have been saved.') && (
                                <span className="settings-saved" role="status">
                                    <Check size={16} aria-hidden="true" />
                                    Preferences saved
                                </span>
                            )}
                        </div>
                    </form>
                    <div className="settings-sharing">
                        <h3>Who can see your collection?</h3>
                        <CollectionSharing user={user} />
                    </div>
                </section>
                <div className="settings-connections">
                    <section className="connection-section" id="discogs">
                        <h2>Discogs</h2>
                        {user.discogsConnected ? (
                            <>
                                <p>
                                    Connected as{' '}
                                    <strong>{user.discogsUsername}</strong>.
                                </p>
                                {!user.importedAt ? (
                                    <ImportStatus user={user} />
                                ) : (
                                    <>
                                        <p>
                                            {user.syncStatus ??
                                                'Ready to import'}
                                            <br />
                                            <small>
                                                Last successful sync:{' '}
                                                {user.lastSyncedAt
                                                    ? new Intl.DateTimeFormat(
                                                          'en-GB',
                                                          {
                                                              dateStyle:
                                                                  'medium',
                                                              timeStyle:
                                                                  'short',
                                                              timeZone:
                                                                  'Europe/Brussels',
                                                          },
                                                      ).format(
                                                          new Date(
                                                              user.lastSyncedAt,
                                                          ),
                                                      )
                                                    : 'Not yet'}
                                            </small>
                                        </p>
                                        <button
                                            className="button"
                                            disabled={connection.processing}
                                            onClick={() =>
                                                connection.post('/discogs/sync')
                                            }
                                        >
                                            Sync collection now
                                        </button>
                                    </>
                                )}
                                <div className="spaced">
                                    <p>
                                        Disconnecting stops syncing but keeps
                                        your records. Reconnect the same Discogs
                                        account to resume.
                                    </p>
                                    <button
                                        className="text-button"
                                        disabled={connection.processing}
                                        onClick={() =>
                                            connection.delete('/discogs')
                                        }
                                    >
                                        Disconnect Discogs
                                    </button>
                                </div>
                            </>
                        ) : (
                            <>
                                <p>Not connected</p>
                                <p>
                                    Connect your Discogs account to import your
                                    collection. We never ask for your Discogs
                                    password.
                                </p>
                                <DiscogsConnectButton
                                    reconnect={Boolean(user.discogsUsername)}
                                />
                            </>
                        )}
                    </section>
                    {googleEnabled && !user.googleConnected && (
                        <section
                            className="connection-section google-settings"
                            aria-labelledby="google-sign-in-title"
                        >
                            <h2 id="google-sign-in-title">Google sign-in</h2>
                            <p>
                                Use Google to sign in to this account. Confirm
                                your current password, then choose the Google
                                account for <strong>{user.email}</strong>.
                            </p>
                            <form
                                className="stack"
                                method="post"
                                action="/settings/google"
                            >
                                <input
                                    type="hidden"
                                    name="_token"
                                    value={csrfToken}
                                />
                                <label htmlFor="current_password">
                                    Current password
                                    <input
                                        id="current_password"
                                        name="current_password"
                                        type="password"
                                        autoComplete="current-password"
                                        required
                                    />
                                </label>
                                <button className="button google-button">
                                    Connect Google
                                </button>
                            </form>
                            <p className="muted spaced">
                                Your password will still work. Google never gets
                                your Plaat Club password, and we don’t access
                                your Gmail or Drive.
                            </p>
                        </section>
                    )}
                </div>
            </div>
            <section
                className="panel settings-delete"
                aria-labelledby="delete-account-heading"
            >
                <div>
                    <h2 id="delete-account-heading">
                        Time to put the record away?
                    </h2>
                    <p>
                        Permanently delete your Plaat Club account and its data.
                        Your Discogs collection stays untouched.
                    </p>
                </div>
                <Link
                    className="button secondary"
                    href="/settings/delete-account"
                >
                    Delete my account
                </Link>
            </section>
        </>
    );
}
