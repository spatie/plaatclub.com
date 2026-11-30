import { Head, useForm, usePage } from '@inertiajs/react';
import { Plus, X } from 'lucide-react';
import { useRef } from 'react';

import { CollectionTabs } from '@/modules/lists/CollectionTabs';
import { RecordListPreview } from '@/modules/lists/RecordListPreview';
import type { ListPreview, ListType } from '@/modules/lists/types';
import { FieldError } from '@/modules/social/FieldError';
import type { SocialProps, Visibility } from '@/modules/social/types';
import { VisibilityPicker } from '@/modules/social/VisibilityPicker';

export function ListsPage({ lists }: { lists: ListPreview[] }) {
    const { auth } = usePage<SocialProps>().props;
    const dialog = useRef<HTMLDialogElement>(null);
    const title = useRef<HTMLHeadingElement>(null);
    const form = useForm({
        name: '',
        type: 'records' as ListType,
        description: '',
        visibility: 'only_me' as Visibility,
    });

    function openDialog() {
        dialog.current?.showModal();
        title.current?.focus();
    }

    return (
        <>
            <Head title="Your lists" />
            <div className="page-heading list-heading lists-overview-heading">
                <div>
                    <h1>
                        {lists.length === 0 ? 'Your collection' : 'Your lists'}
                    </h1>
                    <p className="muted">
                        {lists.length === 0
                            ? `${auth.user?.collectionCount ?? 0} records`
                            : `${lists.length} ${lists.length === 1 ? 'list' : 'lists'}`}
                    </p>
                </div>
                {lists.length > 0 && (
                    <button
                        className="button"
                        type="button"
                        onClick={openDialog}
                    >
                        <Plus size={18} aria-hidden="true" /> Make a list
                    </button>
                )}
            </div>
            <CollectionTabs active="lists" listCount={lists.length} />
            {lists.length > 0 && (
                <button
                    className="button lists-mobile-create"
                    type="button"
                    onClick={openDialog}
                >
                    <Plus size={18} aria-hidden="true" /> Make a list
                </button>
            )}
            <section aria-label="Your lists">
                {lists.length === 0 ? (
                    <div className="list-empty">
                        <h2>No lists yet</h2>
                        <p>
                            Collect favourite albums, make a mixtape, or pick
                            the best tracks by an artist or genre.
                        </p>
                        <button
                            className="button"
                            type="button"
                            onClick={openDialog}
                        >
                            <Plus size={18} aria-hidden="true" /> Make a list
                        </button>
                    </div>
                ) : (
                    <div className="collection-previews list-cards">
                        {lists.map((list) => (
                            <RecordListPreview key={list.id} list={list} />
                        ))}
                    </div>
                )}
            </section>
            <dialog
                ref={dialog}
                className="list-create-dialog"
                aria-labelledby="new-list-title"
                aria-describedby="new-list-description"
                onCancel={(event) => {
                    if (form.processing) event.preventDefault();
                }}
                onClick={(event) => {
                    if (
                        event.target === event.currentTarget &&
                        !form.processing
                    )
                        dialog.current?.close();
                }}
            >
                <div className="list-create-content stack">
                    <div className="list-create-heading">
                        <h2 ref={title} id="new-list-title" tabIndex={-1}>
                            Make a list
                        </h2>
                        <button
                            className="list-create-close"
                            type="button"
                            aria-label="Close new list"
                            disabled={form.processing}
                            onClick={() => dialog.current?.close()}
                        >
                            <X size={22} aria-hidden="true" />
                        </button>
                    </div>
                    <p id="new-list-description">
                        Find your picks in your collection or on Discogs.
                    </p>
                    <form
                        className="stack"
                        onSubmit={(event) => {
                            event.preventDefault();
                            form.post('/lists');
                        }}
                    >
                        <fieldset
                            className="list-type-picker"
                            disabled={form.processing}
                        >
                            <legend>What goes in your list?</legend>
                            {(['records', 'tracks'] as const).map((type) => (
                                <label key={type}>
                                    <input
                                        type="radio"
                                        name="list-type"
                                        value={type}
                                        checked={form.data.type === type}
                                        onChange={() =>
                                            form.setData('type', type)
                                        }
                                    />
                                    <span>
                                        <strong>
                                            {type === 'records'
                                                ? 'Records'
                                                : 'Tracks'}
                                        </strong>
                                        <small>
                                            {type === 'records'
                                                ? 'Whole albums and releases for favourites, wishlists and rainy days.'
                                                : 'Individual songs for a mixtape or the best of an artist or genre.'}
                                        </small>
                                    </span>
                                </label>
                            ))}
                        </fieldset>
                        <FieldError
                            id="type-error"
                            message={form.errors.type}
                        />
                        <label htmlFor="name">
                            List name
                            <input
                                id="name"
                                required
                                maxLength={120}
                                placeholder={
                                    form.data.type === 'tracks'
                                        ? 'The best of Kieran Hebden'
                                        : 'Sunday morning records'
                                }
                                value={form.data.name}
                                onChange={(event) =>
                                    form.setData('name', event.target.value)
                                }
                                aria-invalid={!!form.errors.name}
                                aria-describedby={
                                    form.errors.name ? 'name-error' : undefined
                                }
                            />
                        </label>
                        <FieldError
                            id="name-error"
                            message={form.errors.name}
                        />
                        <label htmlFor="description">
                            <span>
                                A few words <small>Optional</small>
                            </span>
                            <textarea
                                id="description"
                                rows={3}
                                maxLength={2000}
                                aria-invalid={!!form.errors.description}
                                aria-describedby={
                                    form.errors.description
                                        ? 'description-error'
                                        : undefined
                                }
                                value={form.data.description}
                                onChange={(event) =>
                                    form.setData(
                                        'description',
                                        event.target.value,
                                    )
                                }
                            />
                        </label>
                        <FieldError
                            id="description-error"
                            message={form.errors.description}
                        />
                        <div className="list-editor-visibility">
                            <span>Visibility</span>
                            <VisibilityPicker
                                disabled={form.processing}
                                error={form.errors.visibility}
                                label="New list visibility"
                                value={form.data.visibility}
                                onChange={(value) =>
                                    form.setData('visibility', value)
                                }
                            />
                        </div>
                        <div className="actions list-create-actions">
                            <button
                                className="text-button"
                                type="button"
                                disabled={form.processing}
                                onClick={() => dialog.current?.close()}
                            >
                                Cancel
                            </button>
                            <button
                                className="button"
                                disabled={form.processing}
                            >
                                {form.processing
                                    ? 'Creating…'
                                    : form.data.type === 'tracks'
                                      ? 'Make mixtape'
                                      : 'Make list'}
                            </button>
                        </div>
                    </form>
                </div>
            </dialog>
        </>
    );
}
