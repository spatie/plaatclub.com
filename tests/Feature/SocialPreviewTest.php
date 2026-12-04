<?php

use App\Actions\Collections\StoreCollectionRecordAction;
use App\Models\RecordList;
use App\Support\RecordCollection;
use App\Support\RecordShareImage;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;

it('renders crawler-visible homepage and public collection previews with canonical urls', function () {
    $owner = socialUser('previewcollector', 'everyone');
    socialRecord($owner, 'Public preview album');

    $this->get('/')
        ->assertOk()
        ->assertSee('property="og:title" content="Plaat Club"', false)
        ->assertSee('property="og:image" content="'.url('/share/site.jpg?v=2').'"', false)
        ->assertSee('name="twitter:card" content="summary_large_image"', false);

    $this->get('/people/previewcollector?mode=artist')
        ->assertOk()
        ->assertSee('property="og:title" content="Previewcollector’s collection"', false)
        ->assertSee('property="og:image" content="'.e(url('/share/collections/previewcollector.jpg?mode=artist')).'"', false)
        ->assertSee('rel="canonical" href="'.e(url('/previewcollector?mode=artist')).'"', false);
});

it('previews the searched records in the same order as the collection page', function (string $mode, array $positions) {
    $owner = socialUser('filteredpreview', 'everyone');
    $snapshot = app(RecordCollection::class)->snapshot();
    $copies = [];
    foreach ([1991, 2014, 2008, 2020, 1980, 2000, 2010] as $position => $year) {
        $payload = [...$snapshot[$position], 'artist' => 'Grouper', 'artists' => ['Grouper'], 'genres' => ['Electronic'], 'originalYear' => $year];
        $copies[] = app(StoreCollectionRecordAction::class)->execute($owner->records()->make(), [
            'instance_id' => $position + 1, 'payload' => $payload, 'added_at' => '2026-10-'.(10 + $position).' 12:00:00',
        ]);
    }
    socialRecord($owner, 'Unrelated newest album', date: '2026-11-01 12:00:00');
    socialRecord(socialUser('otherpreview', 'everyone'), 'Grouper from another collection');

    $query = http_build_query(['mode' => $mode, 'q' => 'Grouper']);
    $page = $this->get('/filteredpreview?group=&'.$query)->assertOk();
    $preview = $page->inertiaProps('socialPreview');
    $imageUrl = url('/share/collections/filteredpreview.jpg?'.$query);
    expect($preview['image'])->toBe($imageUrl)
        ->and($preview['url'])->toBe(url('/filteredpreview?'.$query))
        ->and(array_slice(array_column($page->inertiaProps('records.data'), 'publicId'), 0, 5))
        ->toBe(array_map(fn (int $position) => $copies[$position]->public_id, $positions));
    $page->assertSee('property="og:image" content="'.e($imageUrl).'"', false);

    $expected = app(RecordShareImage::class)->renderClub('Grouper · Filteredpreview’s collection', '@filteredpreview / Plaat Club',
        array_map(fn (int $position) => ['cover' => $copies[$position]->release->cover], $positions));
    $response = $this->get($imageUrl)->assertOk()->assertHeader('Content-Type', 'image/jpeg');
    expect($response->getContent())->toBe($expected)
        ->and($response->headers->get('Cache-Control'))->toContain('private', 'no-store');
    expect($this->get($imageUrl)->assertOk()->getContent())->toBe($expected);

    $empty = $this->get('/share/collections/filteredpreview.jpg?mode='.$mode.'&q=NoMatches')->assertOk();
    expect($empty->getContent())->toBe(app(RecordShareImage::class)->renderClub('NoMatches · Filteredpreview’s collection', '@filteredpreview / Plaat Club'));

    $copies[$positions[0]]->delete();
    expect($this->get($imageUrl)->assertOk()->getContent())->not->toBe($expected);
    $owner->update(['visibility' => 'only_me']);
    $this->actingAs($owner)->get($imageUrl)->assertNotFound();
})->with([
    'recent' => ['recent', [6, 5, 4, 3, 2]],
    'artist' => ['artist', [3, 1, 6, 2, 5]],
    'genre' => ['genre', [6, 5, 4, 3, 2]],
    'decade' => ['decade', [3, 1, 6, 2, 5]],
]);

it('keeps preview covers on the requested page including group jumps', function () {
    $owner = socialUser('pagedpreview', 'everyone');
    $snapshot = app(RecordCollection::class)->snapshot();
    $copies = [];
    foreach (range(0, 41) as $position) {
        $artist = $position < 38 ? 'Alpha' : 'Zulu';
        $title = sprintf('Album %02d', $position);
        $payload = [...$snapshot[$position], 'artist' => $artist, 'artists' => [$artist], 'title' => $title, 'displayTitle' => $title, 'originalYear' => 2000];
        $copies[] = app(StoreCollectionRecordAction::class)->execute($owner->records()->make(), [
            'instance_id' => $position + 1, 'payload' => $payload, 'added_at' => '2026-10-17 12:00:00',
        ]);
    }

    foreach (['mode=artist&group=Zulu' => [36, 37, 38, 39, 40], 'mode=recent&recordsPage=2' => [5, 4, 3, 2, 1]] as $query => $positions) {
        $page = $this->get('/pagedpreview?'.$query)->assertOk();
        expect(array_slice(array_column($page->inertiaProps('records.data'), 'publicId'), 0, 5))
            ->toBe(array_map(fn (int $position) => $copies[$position]->public_id, $positions));
        $image = $this->get($page->inertiaProps('socialPreview.image'))->assertOk();
        $expected = app(RecordShareImage::class)->renderClub('Pagedpreview’s collection', '@pagedpreview / Plaat Club',
            array_map(fn (int $position) => ['cover' => $copies[$position]->release->cover], $positions));
        expect($image->getContent())->toBe($expected);
    }
});

it('previews a public record without publishing notes or credentials', function () {
    $owner = socialUser('previewrecord', 'everyone');
    $record = socialRecord($owner, 'Preview album');
    $record->update(['shared_note' => 'Shared note secret', 'private_note' => 'Private note secret']);

    $response = $this->get('/shelves/'.$record->public_id)->assertOk()
        ->assertSee('property="og:title" content="Preview album by George Harrison"', false)
        ->assertSee('property="og:type" content="music.album"', false)
        ->assertSee('property="og:image" content="'.url('/share/shelves/'.$record->public_id.'.jpg?v=2').'"', false);

    expect(json_encode($response->inertiaProps('socialPreview')))
        ->not->toContain('Shared note secret', 'Private note secret', $owner->email);

    $this->get('/collections?record='.$record->public_id)->assertOk()
        ->assertSee('property="og:title" content="Preview album by George Harrison"', false)
        ->assertSee('rel="canonical" href="'.$record->url().'"', false);
});

it('uses generic metadata for private collections even for authorized viewers', function (string $visibility) {
    $owner = socialUser('privatepreview', $visibility);
    $friend = socialUser('previewfriend');
    socialFriends($owner, $friend);
    $record = socialRecord($owner, 'Never publish this album');

    foreach ([null, $owner, $friend] as $viewer) {
        auth()->forgetGuards();
        if ($viewer) {
            $this->actingAs($viewer);
        }

        $response = $this->get('/privatepreview');
        if ($viewer) {
            $response->assertOk();
            expect($response->inertiaProps('socialPreview.title'))->toBe('Plaat Club')
                ->and($response->inertiaProps('socialPreview.image'))->toBe(url('/share/site.jpg?v=2'));
        } else {
            $response->assertRedirect('/login')->assertDontSee('Never publish this album');
        }
        $this->get('/share/collections/privatepreview.jpg')->assertNotFound();
        $this->get('/share/shelves/'.$record->public_id.'.jpg')->assertNotFound();
    }

    $response = $this->actingAs($owner)->get('/shelves/'.$record->public_id)->assertOk();
    expect($response->inertiaProps('socialPreview.title'))->toBe('Plaat Club');
})->with(['only_me', 'friends']);

it('serves the dedicated homepage artwork without reusing the previous cached image', function () {
    $oldKey = 'social-preview:v3:'.hash('sha256', json_encode(['home'], JSON_THROW_ON_ERROR));
    Cache::put($oldKey, base64_encode('old homepage artwork'), now()->addDay());

    $expected = app(RecordShareImage::class)->renderHome();

    foreach (['/share/site.jpg?v=2', '/share/site.jpg'] as $url) {
        $response = $this->get($url)->assertOk()->assertHeader('Content-Type', 'image/jpeg');

        expect($response->getContent())->toBe($expected);
    }
});

it('preserves personalized artwork for empty public collections', function () {
    $owner = socialUser('emptypreview', 'everyone');
    $image = app(RecordShareImage::class);
    $expected = $image->renderClub('Emptypreview’s collection', '@emptypreview / Plaat Club');

    $response = $this->get('/share/collections/emptypreview.jpg')->assertOk();

    expect($response->getContent())->toBe($expected)->not->toBe($image->renderHome());

    $owner->update(['visibility' => 'only_me']);
    $this->actingAs($owner)->get('/share/collections/emptypreview.jpg')->assertNotFound();
});

it('serves the revised record artwork instead of stale cached artwork', function () {
    $record = socialRecord(socialUser('freshpreview', 'everyone'), 'Hope Downs');
    $fields = Arr::only($record->payload, ['cover', 'artist', 'displayTitle', 'originalYear']);
    $oldKey = 'social-preview:v3:'.hash('sha256', json_encode($fields, JSON_THROW_ON_ERROR));
    Cache::put($oldKey, base64_encode('old record artwork'), now()->addDay());

    foreach (['/share/shelves/'.$record->public_id.'.jpg?v=2', '/share/shelves/'.$record->public_id.'.jpg'] as $url) {
        $response = $this->get($url)->assertOk()->assertHeader('Content-Type', 'image/jpeg');
        expect($response->getContent())->not->toBe('old record artwork');
        $dimensions = getimagesizefromstring($response->getContent());
        expect([$dimensions[0], $dimensions[1]])->toBe([1200, 630]);
    }
});

it('serves real jpeg previews without permanently publishing collection membership', function () {
    $owner = socialUser('imagepreview', 'everyone');
    $record = socialRecord($owner, 'Visible preview');

    foreach (['/share/collections/imagepreview.jpg', '/share/shelves/'.$record->public_id.'.jpg'] as $url) {
        $response = $this->get($url)->assertOk()->assertHeader('Content-Type', 'image/jpeg');
        $dimensions = getimagesizefromstring($response->getContent());
        expect([$dimensions[0], $dimensions[1]])->toBe([1200, 630])
            ->and($response->headers->get('Cache-Control'))->toContain('private', 'no-store');
    }

    expect(Storage::disk('public')->allFiles('share'))->toBe([]);

    $owner->update(['visibility' => 'friends']);
    $this->actingAs($owner)->get('/share/collections/imagepreview.jpg')->assertNotFound();
    $this->get('/share/shelves/'.$record->public_id.'.jpg')->assertNotFound();

    $owner->update(['visibility' => 'everyone']);
    $this->get('/share/shelves/'.$record->public_id.'.jpg')->assertOk();
    $record->delete();
    $this->get('/share/shelves/'.$record->public_id.'.jpg')->assertNotFound();
    $owner->delete();
    $this->get('/share/collections/imagepreview.jpg')->assertNotFound();
});

it('keeps mixed-owner copies distinct and refreshes previews when public metadata changes', function () {
    $first = socialRecord(socialUser('firstpreview', 'everyone'), 'First public album');
    $second = socialRecord(socialUser('secondpreview', 'everyone'), 'Second public album');
    $firstImage = $this->get('/share/shelves/'.$first->public_id.'.jpg')->assertOk()->getContent();
    $secondImage = $this->get('/share/shelves/'.$second->public_id.'.jpg')->assertOk()->getContent();
    expect($firstImage)->not->toBe($secondImage);

    app(StoreCollectionRecordAction::class)->execute($first, ['payload' => [...$first->payload, 'displayTitle' => 'Renamed public album']]);
    expect($this->get('/share/shelves/'.$first->public_id.'.jpg')->assertOk()->getContent())->not->toBe($firstImage);
});

it('shares public lists independently of collection privacy with crawler-visible metadata and artwork', function () {
    $owner = socialUser('listpreview', 'only_me');
    $copy = socialRecord($owner, 'Selected album');
    $list = RecordList::query()->create([
        'user_id' => $owner->id, 'name' => 'Desert island discs',
        'description' => 'Eight tracks for a distant shore.', 'visibility' => 'everyone',
    ]);
    $list->entries()->create(['release_id' => $copy->discogs_release_id, 'position' => 0, 'private_note' => 'Never publish this note']);

    $response = $this->get(route('lists.show', $list))->assertOk()
        ->assertSee('property="og:title" content="Desert island discs · Listpreview"', false)
        ->assertSee('property="og:description" content="Eight tracks for a distant shore."', false)
        ->assertSee('property="og:image" content="'.route('socialPreview.list', $list).'"', false)
        ->assertSee('name="twitter:image" content="'.route('socialPreview.list', $list).'"', false)
        ->assertSee('rel="canonical" href="'.route('lists.show', $list).'"', false);
    expect(json_encode($response->inertiaProps('socialPreview')))->not->toContain('Never publish this note', $owner->email);

    $image = $this->get(route('socialPreview.list', $list))->assertOk()->assertHeader('Content-Type', 'image/jpeg');
    $dimensions = getimagesizefromstring($image->getContent());
    expect([$dimensions[0], $dimensions[1]])->toBe([1200, 630])
        ->and($image->headers->get('Cache-Control'))->toContain('private', 'no-store');

    $list->update(['name' => 'New discoveries']);
    expect($this->get(route('socialPreview.list', $list))->assertOk()->getContent())->not->toBe($image->getContent());
    $list->delete();
    $this->get(route('socialPreview.list', $list))->assertNotFound();
});

it('never exposes restricted list artwork or metadata even to an authorized owner or friend', function (string $visibility) {
    $owner = socialUser('restrictedlist');
    $friend = socialUser('listfriend');
    socialFriends($owner, $friend);
    $list = RecordList::query()->create(['user_id' => $owner->id, 'name' => 'Secret selection', 'description' => 'Secret introduction', 'visibility' => 'everyone']);
    $this->get(route('socialPreview.list', $list))->assertOk();

    $list->update(['visibility' => $visibility]);

    foreach ([$owner, $friend] as $viewer) {
        $this->actingAs($viewer)->get(route('socialPreview.list', $list))->assertNotFound();
    }
    $response = $this->actingAs($owner)->get(route('lists.show', $list))->assertOk();
    expect($response->inertiaProps('socialPreview.title'))->toBe('Plaat Club')
        ->and($response->inertiaProps('socialPreview.image'))->toBe(url('/share/site.jpg?v=2'));
    auth()->forgetGuards();
    $this->get(route('socialPreview.list', $list))->assertNotFound();
})->with(['only_me', 'friends']);

it('renders personalized empty list artwork and refreshes it when releases are added or removed', function () {
    $owner = socialUser('emptylist');
    $list = RecordList::query()->create(['user_id' => $owner->id, 'name' => str_repeat('Long summer listening ', 5), 'visibility' => 'everyone']);
    $url = route('socialPreview.list', $list);
    $empty = $this->get($url)->assertOk()->getContent();
    expect($empty)->not->toBe(app(RecordShareImage::class)->renderHome());
    $copy = socialRecord($owner);
    $entry = $list->entries()->create(['release_id' => $copy->discogs_release_id, 'position' => 0]);
    $filled = $this->get($url)->assertOk()->getContent();
    expect($filled)->not->toBe($empty);
    $entry->delete();
    expect($this->get($url)->assertOk()->getContent())->toBe($empty);
});
