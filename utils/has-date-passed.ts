import { connection } from "next/server";

export async function hasDatePassed(date: Date) {
    await connection();
    return Date.now() >= date.getTime();
}
