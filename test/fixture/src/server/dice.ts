let state = 42
const random = () => ((state = (state * 48271) % 2147483647) / 2147483647)
export const pickOne = (list: string) => list[Math.floor(random() * list.length)]
