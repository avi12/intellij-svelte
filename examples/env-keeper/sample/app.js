const port = Number(process.env.PORT);
const database = process.env.DATABASE_URL;

export const config = { port, database };
