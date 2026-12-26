// Hands out whatever a package makes of it, and that package is not installed.
const wrap = require('a-wrapper-that-is-not-there')
const lastWord = (text) => text.trim().split(/\s+/).pop()
module.exports = wrap({ lastWord })
