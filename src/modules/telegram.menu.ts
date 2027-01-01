import { redisclient } from "../lib/redis.ts";
import bot from "../lib/telegram.ts";
import { getSectionLabel } from "../lib/timetable-markdown.ts";
import type { TimetableSection } from "../lib/timetable.ts";

const MENU_KEY = "telegram:menu";

const FIXED_COMMANDS = [
    { command: "start", description: "Start the bot" },
    { command: "help", description: "Show all timetable commands" },
    { command: "contributors", description: "Show who made this bot" },
    { command: "sourcecode", description: "Show the source code link" },
];

export const syncCommandMenu = async (sections: TimetableSection[]): Promise<boolean> => {
    const menu = [
        ...FIXED_COMMANDS,
        ...sections.map(section => ({
            command: section.command.slice(1),
            description: `${getSectionLabel(section)} timetable`,
        })),
    ];
    const version = JSON.stringify(menu);

    try {
        if (await redisclient.get(MENU_KEY) === version) return true;
        await bot.setMyCommands(menu);
        await redisclient.set(MENU_KEY, version);
        return true;
    } catch (err) {
        console.error("syncCommandMenu failed:", err);
        return false;
    }
};
