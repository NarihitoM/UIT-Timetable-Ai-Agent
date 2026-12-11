import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";
import { SECTIONS, DATA_DIR, sectionMatchPattern } from "./constants.ts";
import { Telegramcommand } from "./modules/telegram.command.ts";

describe("SECTIONS", () => {
    it("every section's data file exists on disk", () => {
        for (const section of SECTIONS) {
            const filePath = path.resolve(process.cwd(), DATA_DIR, section.file);
            expect(fs.existsSync(filePath), `${section.file} should exist`).toBe(true);
        }
    });

    it("every command starts with /", () => {
        for (const section of SECTIONS) {
            expect(section.command.startsWith("/")).toBe(true);
        }
    });

    it("no command is contained in another, since the controller matches with includes()", () => {
        const commands = SECTIONS.map((s) => s.command);
        for (const a of commands) {
            for (const b of commands) {
                if (a !== b) expect(b.includes(a), `${a} is inside ${b}`).toBe(false);
            }
        }
    });

    it("every command routes to its own section in the supervisor", () => {
        for (const section of SECTIONS) {
            const hit = SECTIONS.find((s) => sectionMatchPattern(s).test(section.command));
            expect(hit?.key).toBe(section.key);
        }
    });

    it("keys are unique", () => {
        const keys = SECTIONS.map((s) => s.key);
        expect(new Set(keys).size).toBe(keys.length);
    });
});

describe("Telegramcommand.commands", () => {
    it("contains exactly the fixed commands, every section command, and /room last", () => {
        const expected = [
            "/start",
            "/help",
            "/contributors",
            "/sourcecode",
            ...SECTIONS.map((s) => s.command),
            "/room",
        ];
        expect(Telegramcommand.commands).toEqual(expected);
    });
});
