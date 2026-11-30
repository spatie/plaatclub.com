<x-mail::layout>
<x-slot:head>
<style>
@font-face {
    font-family: 'Club Display';
    src: url('{{ ($webPreview ?? false) ? '/fonts/barlow-condensed-bold.woff2' : asset('fonts/barlow-condensed-bold.woff2') }}') format('woff2');
    font-weight: 700;
}
@font-face {
    font-family: 'Club Sans';
    src: url('{{ ($webPreview ?? false) ? '/fonts/dm-sans-regular.woff2' : asset('fonts/dm-sans-regular.woff2') }}') format('woff2');
    font-weight: 400;
}
@font-face {
    font-family: 'Club Sans';
    src: url('{{ ($webPreview ?? false) ? '/fonts/dm-sans-semibold.woff2' : asset('fonts/dm-sans-semibold.woff2') }}') format('woff2');
    font-weight: 600;
}
@media only screen and (max-width: 600px) {
    .body { padding: 0 !important; }
    .digest-masthead, .digest-poster, .digest-row, .digest-section, .digest-signoff, .digest-footer { padding-left: 20px !important; padding-right: 20px !important; }
    .digest-heading { font-size: 48px !important; letter-spacing: -2px !important; }
    .digest-art { width: 120px !important; padding-right: 16px !important; }
    .digest-cover, .digest-missing { width: 104px !important; height: 104px !important; }
    .digest-title { font-size: 25px !important; }
}
</style>
</x-slot:head>
<x-mail::friends-digest :records="$records" :collectors="$collectors" :lists="$lists" :covers="$covers" :web-preview="$webPreview ?? false" :mail-message="$message" />
</x-mail::layout>
