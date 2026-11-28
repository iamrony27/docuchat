const { getDefaultConfig } = require('expo/metro-config');

// All document parsing code is plain JS/TS (pako + JSZip + a small PDF stream
// reader), so no Node builtin shims are required in the Metro graph.
module.exports = getDefaultConfig(__dirname);
