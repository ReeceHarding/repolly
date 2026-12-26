const { readFile } = require('node:fs/promises')
const { LIMIT, pad } = require('./settings')

// Not exported, exported the short way, and exported at the end.
function shortName(name) {
  return name.length > LIMIT ? name.slice(0, LIMIT) + '~' : name
}
exports.initialsOf = function (name) {
  return name.split(' ').map((w) => w.charAt(0).toUpperCase()).join('')
}
const paddedName = (name) => pad(shortName(name))
module.exports.paddedName = paddedName
module.exports.load = async (file) => {
  await readFile(file)
}
