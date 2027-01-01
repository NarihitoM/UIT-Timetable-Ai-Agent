import { describe, it, expect, beforeEach, vi } from "vitest";

const { setMyCommandsMock, redisMock } = vi.hoisted(() => ({
    setMyCommandsMock: vi.fn(),
    redisMock: { get: vi.fn(), set: vi.fn() },
}));

vi.mock("../lib/telegram.ts", () => ({ default: { setMyCommands: setMyCommandsMock } }));
vi.mock("../lib/redis.ts", () => ({ redisclient: redisMock }));

import { syncCommandMenu } from "./telegram.menu.ts";

const section = {
    id: "ke",
    command: "/sem5_ke",
    yearOfStudy: "Year 3",
    yearTitle: "Third Year",
    semesterNumber: 5,
    code: "KE",
    fullName: "Third Year, Knowledge Engineering",
    homeRoom: "322",
    isPublished: true,
};

beforeEach(() => {
    let saved: string | null = null;
    setMyCommandsMock.mockReset().mockResolvedValue(true);
    redisMock.get.mockReset().mockImplementation(async () => saved);
    redisMock.set.mockReset().mockImplementation(async (_key: string, value: string) => { saved = value; });
});

describe("syncCommandMenu", () => {
    it("sends the menu once, and again only when the sections change", async () => {
        await syncCommandMenu([section]);
        await syncCommandMenu([section]);
        expect(setMyCommandsMock).toHaveBeenCalledTimes(1);
        expect(setMyCommandsMock.mock.calls[0][0]).toContainEqual({ command: "sem5_ke", description: "Sem 5 KE timetable" });

        await syncCommandMenu([{ ...section, command: "/sem6_ke", semesterNumber: 6 }]);
        expect(setMyCommandsMock).toHaveBeenCalledTimes(2);
    });

    it("tries again next time when Telegram refuses the menu, without throwing", async () => {
        setMyCommandsMock.mockRejectedValueOnce(new Error("429"));

        await expect(syncCommandMenu([section])).resolves.toBeUndefined();
        await syncCommandMenu([section]);

        expect(setMyCommandsMock).toHaveBeenCalledTimes(2);
    });
});
