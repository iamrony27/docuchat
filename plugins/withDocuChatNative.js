/* Local config plugin: installs the Stage B PDF page renderer into the native project.
   Source lives in native/pdf so it can be reviewed independently of generated code. */
const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('@expo/config-plugins');

module.exports = function withDocuChatNative(config) {
  return withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const root = modConfig.modRequest.projectRoot;
      const srcDir = path.join(root, 'native', 'pdf');
      const destDir = path.join(root, 'android', 'app', 'src', 'main', 'java', 'com', 'docuchat', 'app', 'pdf');
      fs.mkdirSync(destDir, { recursive: true });
      for (const file of fs.readdirSync(srcDir)) {
        if (file.endsWith('.kt')) {
          fs.copyFileSync(path.join(srcDir, file), path.join(destDir, file));
        }
      }

      const appPath = path.join(root, 'android', 'app', 'src', 'main', 'java', 'com', 'docuchat', 'app', 'MainApplication.kt');
      let contents = fs.readFileSync(appPath, 'utf8');
      if (!contents.includes('PdfRenderPackage')) {
        contents = contents.replace(
          '// add(MyReactNativePackage())',
          '// add(MyReactNativePackage())\n          add(com.docuchat.app.pdf.PdfRenderPackage())'
        );
        fs.writeFileSync(appPath, contents);
      }
      return modConfig;
    },
  ]);
};
