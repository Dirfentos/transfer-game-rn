const { withAndroidManifest } = require("@expo/config-plugins");

module.exports = function withOptionalPortrait(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    manifest["uses-feature"] = manifest["uses-feature"] || [];
    const name = "android.hardware.screen.portrait";
    const existing = manifest["uses-feature"].find(
      (f) => f.$["android:name"] === name
    );
    if (existing) {
      existing.$["android:required"] = "false";
    } else {
      manifest["uses-feature"].push({
        $: { "android:name": name, "android:required": "false" },
      });
    }
    return cfg;
  });
};