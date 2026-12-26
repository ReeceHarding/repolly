// Blows up while loading, because DATABASE_URL is missing. The function below can be asked all the same.
const db = new URL(process.env.DATABASE_URL!)

export const host = () => db.hostname
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
