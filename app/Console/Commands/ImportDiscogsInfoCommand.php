<?php

namespace App\Console\Commands;

use App\Actions\Discogs\ImportReleaseInfoAction;
use App\Models\Release;
use App\Support\DiscogsRateLimitException;
use App\Support\EdgeCache;
use Illuminate\Console\Command;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;

class ImportDiscogsInfoCommand extends Command
{
    protected $signature = 'records:import-discogs-info';

    protected $description = 'Import missing artist biographies, release notes and credits without changing collection data';

    public function handle(ImportReleaseInfoAction $importReleaseInfo): int
    {
        $releases = Release::query()->whereHas('records')
            ->where(fn ($query) => $query->whereNull('info_imported_at')->orWhereNull('data->discogsTextLinks')
                ->orWhereLike('release_notes', '%[m%')->orWhereLike('release_notes', '%[r%')
                ->orWhereHas('artists', fn ($artists) => $artists->whereLike('profile', '%[m%')->orWhereLike('profile', '%[r%')))
            ->lazyById(100);
        $legacyIds = array_fill_keys(Release::query()->whereHas('records.user', fn ($query) => $query->where('legacy_owner', true))->pluck('id')->all(), true);
        $imported = 0;
        $legacyChanged = false;

        try {
            foreach ($releases as $release) {
                $releaseId = $release->id;
                try {
                    if (! $release->info_imported_at || ! isset($release->data['discogsTextLinks'])) {
                        $this->info("Importing Discogs information for release {$releaseId}...");
                        $importReleaseInfo->execute($releaseId);
                    } elseif (! $importReleaseInfo->backfillTextLinks($release)) {
                        continue;
                    }
                } catch (ConnectionException|RequestException|DiscogsRateLimitException $exception) {
                    $reason = $exception instanceof RequestException ? 'HTTP '.$exception->response->status() : class_basename($exception);
                    $this->error("Import stopped: {$reason}. Saved information was kept; rerun this command to resume.");

                    return self::FAILURE;
                }

                $legacyChanged = $legacyChanged || isset($legacyIds[$releaseId]);
                $imported++;
            }
        } finally {
            if ($legacyChanged) {
                app(EdgeCache::class)->purge();
            }
        }

        $this->comment("Imported information for {$imported} releases.");

        return self::SUCCESS;
    }
}
