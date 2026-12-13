import { createElement, type ReactNode } from 'react';

export function safeExternalUrl(value?: string | null): string | undefined {
    if (!value) return undefined;

    try {
        const url = new URL(value);
        if (url.protocol === 'https:' || url.protocol === 'http:') {
            return url.href;
        }
    } catch {
        return undefined;
    }

    return undefined;
}

type Entity = 'a' | 'r' | 'l' | 'm';

export function discogsEntityUrl(type: Entity, value: string) {
    const entity = { a: 'artist', r: 'release', l: 'label', m: 'master' }[type];

    return /^\d+$/.test(value)
        ? `https://www.discogs.com/${entity}/${value}`
        : `https://www.discogs.com/search/?type=${entity}&q=${encodeURIComponent(value)}`;
}

export function discogsText(
    text: string,
    links: Record<string, string> = {},
): ReactNode[] {
    const root: ReactNode[] = [];
    const stack: {
        tag: string;
        opening: string;
        children: ReactNode[];
        href?: string;
    }[] = [];
    const children = () => stack.at(-1)?.children ?? root;
    const tokens =
        /\[(\/?[bi]|\/url|url=[^\]\r\n]+|m=?\d+|[arl](?:\d+|=[^\]\r\n]+))\]/gi;
    const link = (href: string, key: number, ...label: ReactNode[]) =>
        createElement(
            'a',
            { key, href, target: '_blank', rel: 'noopener noreferrer' },
            ...label,
        );
    let offset = 0;

    for (const match of text.matchAll(tokens)) {
        children().push(text.slice(offset, match.index));
        offset = match.index + match[0].length;
        const token = match[1];
        const tag = token.toLowerCase();

        if (tag === 'b' || tag === 'i') {
            stack.push({ tag, opening: match[0], children: [] });
            continue;
        }

        if (tag.startsWith('/')) {
            if (stack.at(-1)?.tag !== tag.slice(1)) {
                children().push(match[0]);
                continue;
            }

            const frame = stack.pop()!;
            children().push(
                frame.href
                    ? link(frame.href, match.index, ...frame.children)
                    : createElement(
                          frame.tag === 'b' ? 'strong' : 'em',
                          { key: match.index },
                          ...frame.children,
                      ),
            );
            continue;
        }

        if (stack.some((frame) => frame.href)) {
            children().push(match[0]);
            continue;
        }

        if (tag.startsWith('url=')) {
            const href = safeExternalUrl(
                token
                    .slice(4)
                    .trim()
                    .replace(/^(['"])(.*)\1$/, '$2'),
            );
            if (!href) {
                children().push(match[0]);
                continue;
            }
            stack.push({ tag: 'url', opening: match[0], children: [], href });
            continue;
        }

        const type = tag[0] as Entity;
        const value = token.slice(token[1] === '=' ? 2 : 1);
        const id = Number(value);
        const name = { a: 'Artist', r: 'Release', l: 'Label', m: 'Master' }[
            type
        ];
        const label = /^\d+$/.test(value)
            ? (token[1] === '=' && links[`${type}=${id}`]) ||
              links[`${type}${id}`] ||
              `${name} ${value}`
            : value;
        children().push(
            link(discogsEntityUrl(type, value), match.index, label),
        );
    }

    children().push(text.slice(offset));

    while (stack.length) {
        const frame = stack.pop()!;
        children().push(frame.opening, ...frame.children);
    }

    return root;
}
