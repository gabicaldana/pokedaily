/** "1 moeda", "10 moedas". */
export const coinsLabel = (n: number) => `${n} ${Math.abs(n) === 1 ? 'moeda' : 'moedas'}`;
