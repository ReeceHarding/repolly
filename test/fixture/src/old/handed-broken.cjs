// Fails while it makes what it hands out.
const { folders } = require('./settings-that-are-not-there')
const firstWord = (text) => text.trim().split(/\s+/)[0]
module.exports = { firstWord, home: folders.home.path.toUpperCase().missing.here }
