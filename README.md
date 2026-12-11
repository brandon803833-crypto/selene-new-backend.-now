# Selene website source files

This folder contains the static resources recovered from the uploaded ZIP:
JavaScript, CSS, images, SVGs, and related assets.

## Important limitation

The uploaded archive did NOT contain the original main HTML document (`index.html`).
The two `saved_resource*.html` files are empty `about:blank` placeholders, not the site page.
Therefore this folder is not a complete deployable website by itself.

The scripts also expect the original page markup and supporting proxy/backend services.
In particular, the proxy and relay functionality cannot be made operational by uploading
these static files alone. The brand configuration identifies the site as Selene
(`selene.lat`), and the backend configuration in this archive is not a complete
self-hosted backend setup.

## Using these files

1. Extract this folder on your computer.
2. Use the CSS, JavaScript, and image assets as source material for your own site.
3. Rebuild the missing HTML page and configure your own backend/proxy services before
   expecting the full original functionality to work.
4. Review the code and confirm you have permission to reuse any third-party code,
   images, logos, and services before publishing.

JavaScript files have been renamed from `.js.download` to `.js` so they have
normal script file extensions. Their contents have not been rewritten.
