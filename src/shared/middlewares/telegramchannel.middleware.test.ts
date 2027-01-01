import { describe, it, expect, beforeEach, vi } from "vitest";
import type { Request, Response, NextFunction } from "express";
import { BaseMiddleware } from "./telegramchannel.middleware.ts";

function makeRes(): Response {
    const res: any = {};
    res.status = vi.fn(() => res);
    res.send = vi.fn(() => res);
    return res as Response;
}

function makeReq(header?: string): Request {
    return { get: (name: string) => (name === "X-Telegram-Bot-Api-Secret-Token" ? header : undefined) } as Request;
}

beforeEach(() => {
    process.env.TELEGRAM_WEBHOOK_SECRET = "the-real-secret";
});

describe("Telegrammiddleware", () => {
    it("lets a request carrying the right secret through", async () => {
        const next = vi.fn() as unknown as NextFunction;
        const res = makeRes();

        await BaseMiddleware.Telegrammiddleware(makeReq("the-real-secret"), res, next);

        expect(next).toHaveBeenCalled();
        expect(res.status).not.toHaveBeenCalled();
    });

    it("rejects a forged update with no secret or the wrong one", async () => {
        for (const header of [undefined, "", "guessed"]) {
            const next = vi.fn() as unknown as NextFunction;
            const res = makeRes();

            await BaseMiddleware.Telegrammiddleware(makeReq(header), res, next);

            expect(next).not.toHaveBeenCalled();
            expect(res.status).toHaveBeenCalledWith(401);
        }
    });

    it("rejects everything when the secret was never configured", async () => {
        delete process.env.TELEGRAM_WEBHOOK_SECRET;
        const next = vi.fn() as unknown as NextFunction;
        const res = makeRes();

        await BaseMiddleware.Telegrammiddleware(makeReq(undefined), res, next);

        expect(next).not.toHaveBeenCalled();
        expect(res.status).toHaveBeenCalledWith(401);
    });
});

describe("MenuSyncmiddleware", () => {
    const makeMenuReq = (header?: string) =>
        ({ get: (name: string) => (name === "Authorization" ? header : undefined) }) as Request;

    it("only lets the right secret through once one is set", async () => {
        process.env.CRON_SECRET = "menu-secret";

        for (const [header, isAllowed] of [["Bearer menu-secret", true], ["Bearer guessed", false], ["menu-secret", false], [undefined, false]] as const) {
            const next = vi.fn() as unknown as NextFunction;
            const res = makeRes();

            await BaseMiddleware.MenuSyncmiddleware(makeMenuReq(header), res, next);

            expect(next).toHaveBeenCalledTimes(isAllowed ? 1 : 0);
            if (!isAllowed) expect(res.status).toHaveBeenCalledWith(401);
        }
    });

    it("stays open until a secret is set", async () => {
        delete process.env.CRON_SECRET;
        const next = vi.fn() as unknown as NextFunction;

        await BaseMiddleware.MenuSyncmiddleware(makeMenuReq(), makeRes(), next);

        expect(next).toHaveBeenCalled();
    });
});
