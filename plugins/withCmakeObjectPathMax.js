// Expo config plugin: lets CMake shorten long object-file paths.
//
// On Windows the New Architecture C++ build (codegen of native libraries)
// produces object paths longer than MAX_PATH (260), and ninja fails with
// "Filename longer than 260 characters" when the project lives in a deep
// folder. CMAKE_OBJECT_PATH_MAX makes CMake hash those paths. Harmless on
// other platforms. 240 leaves room for the md5 prefix CMake uses (the
// longest object path becomes 238 chars); 200 is too small and CMake then
// gives up shortening. See docs/DECISIONES.md (D-17).
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '-DCMAKE_OBJECT_PATH_MAX';

module.exports = function withCmakeObjectPathMax(config, { max = 240 } = {}) {
  return withAppBuildGradle(config, (cfg) => {
    if (cfg.modResults.language !== 'groovy') return cfg;
    if (cfg.modResults.contents.includes(MARKER)) return cfg;
    cfg.modResults.contents = cfg.modResults.contents.replace(
      /defaultConfig\s*\{/,
      (match) =>
        `${match}\n        externalNativeBuild {\n            cmake {\n                arguments "${MARKER}=${max}"\n            }\n        }`,
    );
    return cfg;
  });
};
