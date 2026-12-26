const wrap = require('a-wrapper-that-is-not-there')
const lastLetter = (text) => text.trim().slice(-1)
module.exports = wrap(lastLetter)
const firstLetter = (text) => text.trim().slice(0, 1)
