import { SECTIONS } from "../constants.ts";

class Telegramcommand {
    // Section commands are derived from SECTIONS in constants.ts (single source of
    // truth). The controller's commands.slice(4) assumes everything from index 4
    // onward is a rate-limited command.
    static commands = [
        "/start",
        "/help",
        "/contributors",
        "/sourcecode",
        ...SECTIONS.map(s => s.command),
    ]
}

export {
    Telegramcommand
}