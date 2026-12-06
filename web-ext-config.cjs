module.exports = {
  build: {
    filename: 'larpy-party-{version}.xpi',
    overwriteDest: true
  },
  ignoreFiles: [
    'tools',
    'README.md',
    'CHANGELOG.md',
    'web-ext-config.cjs',
    '.editorconfig',
    '.prettierrc.json',
    '.prettierignore',
    '.gitignore',
    '.gitattributes',
    '_metadata'
  ]
};
