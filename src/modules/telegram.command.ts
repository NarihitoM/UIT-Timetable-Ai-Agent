import type { TimetableSection } from "../lib/timetable.ts";

const TIMETABLE_COMMAND = /^\/(?:sem\d+|master)(?:_|$)/;

class Telegramcommand {
    static commands = [
        "/start",
        "/help",
        "/contributors",
        "/sourcecode",
    ]

    static timetableCommands = (text: string): string[] => {
        const commands = text.toLowerCase().match(/\/[a-z0-9_]+/g) ?? [];
        return [...new Set(commands)].filter(command => TIMETABLE_COMMAND.test(command));
    };

    static helpText = (sections: TimetableSection[]): string => {
        const groups = new Map<string, string[]>();
        for (const section of sections) {
            const title = section.yearOfStudy === "Master" ? "Master" : `Semester ${section.semesterNumber}`;
            groups.set(title, [...(groups.get(title) ?? []), section.command]);
        }

        const list = [...groups].map(([title, commands]) => `${title}:\n- ${commands.join(", ")}`);
        return [
            "You can use these commands for each timetable:",
            ...list,
            "Also if you want to add to groups or channels, don't forget to give the bot admin permissions.",
        ].join("\n\n");
    };
}

export {
    Telegramcommand
}
