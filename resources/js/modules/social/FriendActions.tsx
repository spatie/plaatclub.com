import { useForm } from '@inertiajs/react';

export function FriendActions({
    actions,
    personId,
    onSuccess,
}: {
    actions: { value: string; label: string }[];
    personId: string;
    onSuccess?: () => void;
}) {
    const form = useForm({ action: '' });
    return (
        <div className="actions friend-actions">
            {actions.map((action) => (
                <button
                    className={
                        action.value === 'unfriend' ||
                        action.value === 'cancel' ||
                        action.value === 'decline'
                            ? 'text-button'
                            : 'button'
                    }
                    key={action.value}
                    disabled={form.processing}
                    onClick={() => {
                        if (form.processing) return;
                        form.transform(() => ({ action: action.value }));
                        form.post(`/friends/${personId}`, {
                            preserveScroll: true,
                            onSuccess,
                        });
                    }}
                >
                    {action.label}
                </button>
            ))}
        </div>
    );
}
