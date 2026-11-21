const { withAppDelegate } = require('expo/config-plugins')
const { mergeContents } = require('@expo/config-plugins/build/utils/generateCode')

module.exports = function withLocalData(config) {
  return withAppDelegate(config, (config) => {
    if (config.modResults.language !== 'swift') throw new Error('Expected the Expo Swift app delegate.')
    const { contents } = mergeContents({
      tag: 'tally-foundation',
      src: config.modResults.contents,
      anchor: /^import React$/,
      offset: 0,
      comment: '//',
      newSrc: 'import Foundation',
    })
    config.modResults.contents = mergeContents({
      tag: 'tally-local-data',
      src: contents,
      anchor: /\) -> Bool \{/,
      offset: 1,
      comment: '//',
      newSrc: [
        '    // Expo SQLite keeps Tally’s training and photos in Documents/SQLite.',
        '    do {',
        '      var dataDirectory = try FileManager.default.url(for: .documentDirectory, in: .userDomainMask, appropriateFor: nil, create: true)',
        '        .appendingPathComponent("SQLite", isDirectory: true)',
        '      try FileManager.default.createDirectory(at: dataDirectory, withIntermediateDirectories: true)',
        '      var values = URLResourceValues()',
        '      values.isExcludedFromBackup = true',
        '      try dataDirectory.setResourceValues(values)',
        '    } catch {',
        '      NSLog("Unable to exclude the Tally data directory from system backup: %@", String(describing: error))',
        '    }',
      ].join('\n'),
    }).contents
    return config
  })
}
