<?php

namespace App\Actions\Discogs;

use App\Actions\Collections\StoreReleaseAction;
use App\Models\Release;
use App\Support\Discogs;
use App\Support\DiscogsRecordMapper;

class ImportReleaseInfoAction
{
    public function __construct(
        protected Discogs $discogs,
        protected DiscogsRecordMapper $mapper,
        protected StoreReleaseAction $storeRelease,
    ) {}

    public function execute(int $releaseId): Release
    {
        $release = $this->discogs->get("releases/{$releaseId}");
        $info = $this->mapper->releaseInfo($release, $this->discogs->artistBios($release['artists'] ?? []));
        $info['discogsTextLinks'] = $this->discogs->textLinks($info);

        return $this->storeRelease->execute($releaseId, $info, replace: true);
    }

    public function backfillTextLinks(Release $release): bool
    {
        $links = $this->discogs->textLinks($release->recordData());
        if ($links === $release->data['discogsTextLinks']) {
            return false;
        }

        $this->storeRelease->execute($release->id, ['discogsTextLinks' => $links], replace: true);

        return true;
    }
}
