import { describe, it, expect } from "vitest";
import { Telegramcommand } from "./telegram.command.ts";

describe("timetableCommands", () => {
    it.each([
        ["/sem5_ke", ["/sem5_ke"]],
        ["/SEM5_KE@uit_bot all", ["/sem5_ke"]],
        ["/sem1_a /sem1_a /sem1_ab", ["/sem1_a", "/sem1_ab"]],
        ["/master", ["/master"]],
        ["/master_year_2 friday", ["/master_year_2"]],
        ["/semester /mastermind /room hello", []],
    ])("reads %s", (text, expected) => {
        expect(Telegramcommand.timetableCommands(text)).toEqual(expected);
    });
});
