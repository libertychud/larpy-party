// Build flags. Release builds ship this file as it is; tools/build-mod-preview.cjs makes a separate copy with
// modPreview on, where anyone can open the mod dashboard with sample data and nothing is sent to /api/mod/.
self.LZ.BUILD = Object.freeze({ modPreview: false });
