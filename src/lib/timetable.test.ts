import { describe, it, expect, beforeEach, vi } from "vitest";

const { queryMock } = vi.hoisted(() => ({ queryMock: vi.fn() }));

vi.mock("@prisma/adapter-pg", () => ({ PrismaPg: class {} }));
vi.mock("@prisma/client", () => ({ PrismaClient: class { $queryRaw = queryMock; } }));

import { getActiveTerm } from "./timetable.ts";

const term = { academicYear: "2026-2027", isPaused: false, pauseMessage: "Soon", sections: [] };
const queries = () => queryMock.mock.calls.map(([parts]) => (parts as string[]).join(""));

beforeEach(() => {
    queryMock.mockReset().mockResolvedValue([term]);
});

describe("getActiveTerm", () => {
    it("applies a due half switch before reading the active half", async () => {
        await expect(getActiveTerm()).resolves.toEqual(term);

        expect(queries()[0]).toContain("apply_scheduled_switch");
        expect(queries()[1]).toContain('"activeHalf"');
    });

    it("still reads the timetables when the switch check fails", async () => {
        vi.spyOn(console, "error").mockImplementation(() => undefined);
        queryMock.mockRejectedValueOnce(new Error("switch failed"));

        await expect(getActiveTerm()).resolves.toEqual(term);
    });
});
