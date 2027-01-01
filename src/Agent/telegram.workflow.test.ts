import { describe, it, expect, beforeEach, vi } from "vitest";
import { HumanMessage, AIMessage } from "@langchain/core/messages";

const { invokeMock } = vi.hoisted(() => ({ invokeMock: vi.fn() }));

vi.mock("./telegram.model.ts", () => ({
    submodel: { invoke: invokeMock },
}));

import TelegramTimetableagent, { extractFinalAnswer, invokeWithRetry, isConnectionError } from "./telegram.workflow.ts";

beforeEach(() => {
    invokeMock.mockReset();
});

const ask = (text: string) =>
    TelegramTimetableagent.invoke({
        messages: [new HumanMessage(text)],
        section: "Sem 1 A",
        timetable: "## MONDAY",
    });

describe("TelegramTimetableagent", () => {
    it("returns the agent's reply, not the echoed input (Bug 1 regression guard)", async () => {
        invokeMock.mockResolvedValue(new AIMessage("MOCKED ANSWER"));

        expect(extractFinalAnswer(await ask("/sem1_a"))).toBe("MOCKED ANSWER");
    });

    it("gives the model the section and its timetable", async () => {
        invokeMock.mockResolvedValue(new AIMessage("ok"));

        await ask("/sem1_a");
        const prompt = invokeMock.mock.calls[0][0][0].content;

        expect(prompt).toContain("timetable assistant for Sem 1 A");
        expect(prompt).toContain("## MONDAY");
    });

    it.each([
        ["/sem1_a", "Show my next class"],
        ["/sem1_a@uit_bot", "Show my next class"],
        ["/sem1_a monday", "monday"],
    ])("turns %s into the question %s", async (text, question) => {
        invokeMock.mockResolvedValue(new AIMessage("ok"));

        await ask(text);

        expect(invokeMock.mock.calls[0][0].at(-1).content).toBe(question);
    });

    it("uses AIMessage (not HumanMessage) for the invoke-failure fallback (Bug 3 regression guard)", async () => {
        invokeMock.mockRejectedValue(Object.assign(new Error("groq down"), { code: "ECONNREFUSED" }));

        const result = await ask("/sem1_a");

        expect(result.messages.at(-1)).toBeInstanceOf(AIMessage);
        expect(extractFinalAnswer(result)).toContain("Failed to query timetable for Sem 1 A");
    });
});

describe("extractFinalAnswer", () => {
    it("never echoes the question when nothing answered", () => {
        expect(extractFinalAnswer({ messages: [new HumanMessage("gibberish")] })).not.toBe("gibberish");
    });
});

describe("invokeWithRetry", () => {
    it("retries a failing call and returns the eventual success", async () => {
        invokeMock
            .mockRejectedValueOnce(new Error("503 service unavailable"))
            .mockRejectedValueOnce(new Error("429 rate limited"))
            .mockResolvedValueOnce(new AIMessage("third time lucky"));

        const result = await invokeWithRetry([new HumanMessage("hi")], 3);

        expect(result.content).toBe("third time lucky");
        expect(invokeMock).toHaveBeenCalledTimes(3);
    });

    it("gives up after the configured number of attempts", async () => {
        invokeMock.mockRejectedValue(new Error("500 boom"));

        await expect(invokeWithRetry([new HumanMessage("hi")], 3)).rejects.toThrow("500 boom");
        expect(invokeMock).toHaveBeenCalledTimes(3);
    });

    it("does not retry a connection error", async () => {
        const err = Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED" });
        invokeMock.mockRejectedValue(err);

        await expect(invokeWithRetry([new HumanMessage("hi")], 3)).rejects.toThrow("ECONNREFUSED");
        expect(invokeMock).toHaveBeenCalledTimes(1);
    });

    it("treats a fetch failure as a connection error", () => {
        expect(isConnectionError(new Error("fetch failed"))).toBe(true);
        expect(isConnectionError(new Error("429 rate limited"))).toBe(false);
    });
});
