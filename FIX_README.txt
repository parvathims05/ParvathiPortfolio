PARVATHIVERSE - BLANK SCREEN FIX

This version fixes the KTX2 texture-decoder error shown in Chrome DevTools.

What changed:
- Configured KTX2Loader before the apartment GLB is loaded.
- Added the Basis transcoder files under public/basis.
- Removed the unconfigured model preload that could start loading before the decoder was configured.
- Added a visible recovery message for a room loading error.

To run:
1. Extract this ZIP.
2. Open the ParvathiVerse folder in VS Code.
3. Open Terminal in that folder.
4. Run: npm install
5. Run: npm run dev
6. Open the localhost address printed by Vite.

Keep the internet connection active because the furnished apartment model is still loaded from tevy.dev.

If the room still cannot load, open DevTools > Console and share the new red error message.
