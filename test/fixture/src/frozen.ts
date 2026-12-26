// Freezes a package that is not installed. Whoever loads after this one still has to get something out of it.
import settings from 'settings-that-are-not-there'
const OPTIONS = Object.freeze(settings)
export const optionNamed = (name: string) => OPTIONS[name]
