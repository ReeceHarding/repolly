// The colours come from a package that is not installed here, so nobody can tell what this gives back.
import oc from 'open-color'
const five = (colour: 'teal' | 'red'): string[] => [0, 2, 4, 6, 8].map((i) => oc[colour][i])
const COLORS = { teal: five('teal'), red: five('red'), grey: ['#eee', '#ccc'] }
export const allShades = (shade: number) => [COLORS.teal[shade], COLORS.red[shade], COLORS.grey[shade]]
