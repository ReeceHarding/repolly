// A script: it starts working as soon as it loads, and waits for things that are not there.
import { connect } from 'a-database-that-is-not-there'
const PORTS = new Map([['http', 80]])
const { rows } = await connect(process.env.DATABASE_URL).query('select 1')
PORTS.set('mine', await connect(rows[0].name))
if (PORTS.has('mine')) {
  const { port } = await connect(rows[0].name)
  PORTS.set('yours', port)
  if (port > 0) await new Promise(() => {})
  throw new Error('no port: ' + (await port))
}
await new Promise(() => PORTS.set('nobody', 0))
export const portOf = (address: string) => Number(address.split(':').at(-1)) || PORTS.get('http')
