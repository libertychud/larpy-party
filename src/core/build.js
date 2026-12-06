// Build flags. Release builds ship this file as it is; tools/build-mod-preview.cjs makes a separate copy with
// modPreview on, which unlocks the mod dashboard for any account (it still uses the real API; see src/views/mod.js).
self.LZ.BUILD = Object.freeze({ modPreview: false });
