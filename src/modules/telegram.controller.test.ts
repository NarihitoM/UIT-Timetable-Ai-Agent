import { describe, it, expect, beforeEach, vi } from "vitest";
import type { Request, Response } from "express";

const { sendMessageMock, sendChatActionMock, editMessageTextMock, setMyCommandsMock, invokeMock, getActiveTermMock, getPublishedClassesMock, redisMock, redisState } = vi.hoisted(() => {
    const store = new Map<string, { expiresAt: number }>();
    return {
        sendMessageMock: vi.fn(),
        sendChatActionMock: vi.fn(),
        editMessageTextMock: vi.fn(),
        setMyCommandsMock: vi.fn(),
        invokeMock: vi.fn(),
        getActiveTermMock: vi.fn(),
        getPublishedClassesMock: vi.fn(),
        redisState: store,
        redisMock: { set: vi.fn(), get: vi.fn(), del: vi.fn(), ttl: vi.fn() },
    };
});

vi.mock("../lib/telegram.ts", () => ({
    default: { sendMessage: sendMessageMock, editMessageText: editMessageTextMock, sendChatAction: sendChatActionMock, setMyCommands: setMyCommandsMock },
}));

vi.mock("../lib/timetable.ts", () => ({
    getActiveTerm: getActiveTermMock,
    getPublishedClasses: getPublishedClassesMock,
}));

vi.mock("../lib/redis.ts", () => ({ redisclient: redisMock }));

vi.mock("../lib/memory.ts", () => ({
    loadHistory: vi.fn(async () => []),
    saveTurn: vi.fn(async () => undefined),
}));

vi.mock("../Agent/telegram.workflow.ts", () => ({
    default: { invoke: invokeMock },
    extractFinalAnswer: (result: any) => result?.answer ?? "mocked answer",
}));

import { Telegramcontroller } from "./telegram.controller.ts";
import type { TimetableSection } from "../lib/timetable.ts";

function makeSection(semesterNumber: number, code: string, isPublished = true): TimetableSection {
    return {
        id: `section-${semesterNumber}-${code}`,
        command: `/sem${semesterNumber}_${code.toLowerCase()}`,
        yearOfStudy: "Year 1",
        yearTitle: "First Year",
        semesterNumber,
        code,
        fullName: `First Year, Section ${code}`,
        homeRoom: "215",
        isPublished,
    };
}

const activeTerm = {
    academicYear: "2026-2027",
    isPaused: false,
    pauseMessage: "Timetables are being updated.",
    sections: [makeSection(1, "A"), makeSection(1, "B", false), makeSection(3, "A")],
};

function makeRes(): Response {
    const res: any = {};
    res.status = vi.fn(() => res);
    res.send = vi.fn(() => res);
    res.json = vi.fn(() => res);
    return res as Response;
}

function makeReq(chatId: number, text: string, messageId?: number): Request {
    return { body: { message: { chat: { id: chatId }, text, message_id: messageId } } } as unknown as Request;
}

// A channel post the bot itself made: no `from` field, so only the message_id gives it away.
function makeOwnChannelPost(chatId: number, text: string, messageId: number): Request {
    return {
        body: { channel_post: { chat: { id: chatId }, text, message_id: messageId } }
    } as unknown as Request;
}

beforeEach(() => {
    vi.clearAllMocks();
    redisState.clear();

    sendMessageMock.mockResolvedValue({ message_id: 42 });
    editMessageTextMock.mockResolvedValue(true);
    sendChatActionMock.mockResolvedValue(true);
    invokeMock.mockResolvedValue({ answer: "mocked answer" });
    setMyCommandsMock.mockResolvedValue(true);
    getActiveTermMock.mockResolvedValue(activeTerm);
    getPublishedClassesMock.mockResolvedValue([]);

    redisMock.set.mockImplementation(async (key: string, _value: string, opts?: { NX?: boolean; EX?: number }) => {
        const now = Date.now();
        const existing = redisState.get(key);
        if (existing && existing.expiresAt > now) return null;
        redisState.set(key, { expiresAt: now + (opts?.EX ?? 15) * 1000 });
        return "OK";
    });
    redisMock.del.mockImplementation(async (key: string) => {
        redisState.delete(key);
        return 1;
    });
    redisMock.get.mockImplementation(async (key: string) => {
        const existing = redisState.get(key);
        return existing && existing.expiresAt > Date.now() ? "1" : null;
    });
    redisMock.ttl.mockImplementation(async (key: string) => {
        const existing = redisState.get(key);
        if (!existing) return -2;
        return Math.max(0, Math.ceil((existing.expiresAt - Date.now()) / 1000));
    });
});

describe("Telegramcontroller.telegram", () => {
    it("delivers the answer and leaves the cooldown key to expire on its own", async () => {
        invokeMock.mockImplementation(async () => {
            await new Promise((r) => setTimeout(r, 5));
            return { answer: "mocked answer" };
        });

        await Telegramcontroller.telegram(makeReq(111, "/sem1_a"), makeRes());

        expect(sendMessageMock).toHaveBeenCalledWith(
            111,
            expect.stringContaining("mocked answer"),
            expect.objectContaining({ parse_mode: "MarkdownV2" })
        );
        // Deleting it here would end the cooldown the moment the answer landed.
        expect(redisMock.del).not.toHaveBeenCalledWith("telegram:cache:111");
    });

    it("rejects a second request for the same chat while the first is still holding the lock", async () => {
        let resolveInvoke: (v: unknown) => void = () => {};
        invokeMock.mockImplementation(
            () => new Promise((resolve) => { resolveInvoke = resolve; })
        );

        const firstCall = Telegramcontroller.telegram(makeReq(222, "/sem1_a"), makeRes());
        // Let the first request acquire the lock and reach the (paused) invoke call.
        await new Promise((r) => setTimeout(r, 0));

        await Telegramcontroller.telegram(makeReq(222, "/sem1_a"), makeRes());

        expect(sendMessageMock).toHaveBeenCalledWith(222, expect.stringContaining("Do Not Spam"));

        resolveInvoke({ answer: "mocked answer" });
        await firstCall;
    });

    it("shows a typing indicator instead of a wait message", async () => {
        await Telegramcontroller.telegram(makeReq(444, "/sem1_a"), makeRes());

        expect(sendChatActionMock).toHaveBeenCalledWith(444, "typing");
        expect(sendMessageMock).not.toHaveBeenCalledWith(444, expect.stringContaining("Please wait while"));
    });

    it("still answers when the typing indicator blows up", async () => {
        sendChatActionMock.mockImplementation(() => { throw new Error("sendChatAction exploded"); });

        await Telegramcontroller.telegram(makeReq(555, "/sem1_a"), makeRes());

        expect(invokeMock).toHaveBeenCalledTimes(1);
        expect(sendMessageMock).toHaveBeenCalledWith(555, expect.stringContaining("mocked answer"), expect.anything());
    });

    it("keeps the cooldown after the first request finishes, so commands cannot be spammed", async () => {
        await Telegramcontroller.telegram(makeReq(333, "/sem1_a"), makeRes());
        await Telegramcontroller.telegram(makeReq(333, "/sem1_a"), makeRes());

        expect(sendMessageMock).toHaveBeenCalledWith(333, expect.stringContaining("Do Not Spam"));
        expect(invokeMock).toHaveBeenCalledTimes(1);
    });

    it("ignores its own post coming back as a channel_post, even when it looks like a command", async () => {
        // The bot answers in a channel; Telegram hands that same post back to the webhook.
        sendMessageMock.mockResolvedValue({ message_id: 900 });
        await Telegramcontroller.telegram(makeReq(-100999, "/sem1_a", 1), makeRes());

        const sendsAfterAnswering = sendMessageMock.mock.calls.length;
        invokeMock.mockClear();

        // Worst case: the model's answer began with a slash and named a section command,
        // so the text heuristic would let it straight back into the agent branch.
        await Telegramcontroller.telegram(
            makeOwnChannelPost(-100999, "/sem1_a here is your timetable", 900),
            makeRes()
        );

        expect(invokeMock).not.toHaveBeenCalled();
        expect(sendMessageMock.mock.calls.length).toBe(sendsAfterAnswering);
    });

    it("applies the cooldown per chat, so a group shares one and other chats are unaffected", async () => {
        await Telegramcontroller.telegram(makeReq(-100777, "/sem1_a"), makeRes());
        // A different member of the same group, still the same chat id.
        await Telegramcontroller.telegram(makeReq(-100777, "/sem3_a"), makeRes());
        // An unrelated private chat must not be blocked by the group's cooldown.
        await Telegramcontroller.telegram(makeReq(888, "/sem1_a"), makeRes());

        expect(sendMessageMock).toHaveBeenCalledWith(-100777, expect.stringContaining("Do Not Spam"));
        expect(sendMessageMock).not.toHaveBeenCalledWith(888, expect.stringContaining("Do Not Spam"));
        expect(invokeMock).toHaveBeenCalledTimes(2);
    });

    it("answers from the published classes of the requested section", async () => {
        getPublishedClassesMock.mockResolvedValue([{
            day: "MONDAY", period: 1, courseCode: "CST-1142", courseName: "Calculus",
            type: "L", roomText: "215", teachers: ["Daw Aye Aye"],
        }]);

        await Telegramcontroller.telegram(makeReq(1001, "/sem3_a@uit_bot monday"), makeRes());

        expect(getPublishedClassesMock).toHaveBeenCalledWith("section-3-A");
        expect(invokeMock).toHaveBeenCalledWith(expect.objectContaining({
            section: "Sem 3 A",
            timetable: expect.stringContaining("CST-1142 – Calculus"),
        }));
    });

    it.each(["/sem2_d", "/sem1_ab", "/master"])("points to /help when %s is not in the active half", async (command) => {
        await Telegramcontroller.telegram(makeReq(1002, command), makeRes());

        expect(sendMessageMock).toHaveBeenCalledWith(1002, expect.stringContaining("Use /help to see the active commands."));
        expect(invokeMock).not.toHaveBeenCalled();
    });

    it("sends the pause message for every timetable command while paused", async () => {
        getActiveTermMock.mockResolvedValue({ ...activeTerm, isPaused: true });

        for (const command of ["/sem1_a", "/sem2_d"]) {
            await Telegramcontroller.telegram(makeReq(1003, command), makeRes());
        }

        expect(sendMessageMock.mock.calls).toEqual([
            [1003, "Timetables are being updated."],
            [1003, "Timetables are being updated."],
        ]);
        expect(invokeMock).not.toHaveBeenCalled();
    });

    it("says so when a section has no published timetable", async () => {
        await Telegramcontroller.telegram(makeReq(1004, "/sem1_b"), makeRes());

        expect(sendMessageMock).toHaveBeenCalledWith(1004, expect.stringContaining("Sem 1 B timetable hasn't been published yet"));
        expect(invokeMock).not.toHaveBeenCalled();
    });

    it("refuses two sections in one message", async () => {
        await Telegramcontroller.telegram(makeReq(1005, "/sem1_a /sem3_a"), makeRes());

        expect(sendMessageMock).toHaveBeenCalledWith(1005, "Please request only one section timetable at a time.");
    });

    it("lists the active commands in /help, even while paused", async () => {
        getActiveTermMock.mockResolvedValue({ ...activeTerm, isPaused: true });

        await Telegramcontroller.telegram(makeReq(1006, "/help"), makeRes());

        expect(sendMessageMock).toHaveBeenCalledWith(1006, expect.stringContaining("Semester 1:\n- /sem1_a, /sem1_b\n\nSemester 3:\n- /sem3_a"));
    });

    it("tells the user when the timetables cannot be loaded", async () => {
        getActiveTermMock.mockRejectedValue(new Error("database down"));

        await Telegramcontroller.telegram(makeReq(1007, "/sem1_a"), makeRes());

        expect(sendMessageMock).toHaveBeenCalledWith(1007, expect.stringContaining("can't be loaded right now"));
        expect(invokeMock).not.toHaveBeenCalled();
    });

    it("does not touch the database for commands that are not timetables", async () => {
        for (const command of ["/start", "/contributors", "/sourcecode", "/semester"]) {
            await Telegramcontroller.telegram(makeReq(1008, command), makeRes());
        }

        expect(getActiveTermMock).not.toHaveBeenCalled();
        expect(sendMessageMock).toHaveBeenLastCalledWith(1008, "There is no command with that function.");
    });
});

describe("Telegramcontroller.syncMenu", () => {
    it("sends the active half's commands to Telegram", async () => {
        const res = makeRes();

        await Telegramcontroller.syncMenu({} as Request, res);

        expect(setMyCommandsMock.mock.calls[0][0].map((item: { command: string }) => item.command))
            .toEqual(["start", "help", "contributors", "sourcecode", "sem1_a", "sem1_b", "sem3_a"]);
        expect(res.status).toHaveBeenCalledWith(200);
    });

    it("reports a failure when Telegram or the database refuses", async () => {
        const refused = makeRes();
        setMyCommandsMock.mockRejectedValueOnce(new Error("429"));
        await Telegramcontroller.syncMenu({} as Request, refused);
        expect(refused.status).toHaveBeenCalledWith(502);

        const offline = makeRes();
        getActiveTermMock.mockRejectedValueOnce(new Error("database down"));
        await Telegramcontroller.syncMenu({} as Request, offline);
        expect(offline.status).toHaveBeenCalledWith(502);
    });
});
