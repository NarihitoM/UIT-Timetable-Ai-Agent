import express from "express"
import { Telegramcontroller } from "./telegram.controller.ts";
import { BaseMiddleware } from "../shared/middlewares/telegramchannel.middleware.ts";

const telegramroute = express.Router();

telegramroute.post("/webhook", BaseMiddleware.Telegrammiddleware, Telegramcontroller.telegram);
telegramroute.route("/menu/sync").all(BaseMiddleware.MenuSyncmiddleware).get(Telegramcontroller.syncMenu).post(Telegramcontroller.syncMenu);

export default telegramroute;