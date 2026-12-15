export const bankHome='/trial/index.html#bank';
export function hasBankHome(account){return Boolean(account?.bankOnly||account?.dailyPractice);}
