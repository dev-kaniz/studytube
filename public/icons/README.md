# StudyTube PWA icons

The install manifest uses scalable SVG icons:

- `icon.svg`: standard app icon
- `maskable.svg`: maskable icon with a generous safe area

The SVGs are text assets and are committed directly. The service worker caches the app shell and selected static assets; it does not cache or enable offline playback of YouTube video streams.
