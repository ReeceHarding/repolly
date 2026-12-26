// Found in Home Assistant: where am I?
import path from 'path'
import folders from './folders.cjs'
import broken from './broken.cjs'

export const packagePath = (...parts) => path.resolve(folders.root, 'node_modules', ...parts)
export const rootPath = (...parts) => path.resolve(folders.root, ...parts)
export const brokenPath = (part) => path.join(String(broken.root), 'a', part)
export const brokenToo = (part) => path.join(String(broken.home), 'a', part)

let api
if (process.env.NOWHERE) api = require('nowhere')
const { context, trace } = api
export const stillHere = (word) => word.trim().toUpperCase() + '!'
export const inContext = (name) => `${context.name}: ${name}`
