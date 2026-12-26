const settings = JSON.parse(process.env.NOT_THERE)
module.exports = { root: settings.root, home: settings.home }
