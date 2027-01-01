import type { TimetableClass, TimetableSection } from "./timetable.ts";

const DAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"];
const PERIOD_TIMES = [
    "08:30 – 09:30",
    "09:40 – 10:40",
    "10:50 – 11:50",
    "12:40 – 13:40",
    "13:50 – 14:50",
    "15:00 – 16:00",
];
const LUNCH_BREAK = "- **Break:** 11:50 – 12:40 Lunch Break";
const LAST_MORNING_PERIOD = 3;
const NOT_LISTED = "Not listed";

export const getSectionLabel = (section: TimetableSection): string =>
    section.yearOfStudy === "Master"
        ? section.fullName
        : `Sem ${section.semesterNumber} ${section.code}`;

const formatPeriod = (time: string, info?: TimetableClass): string => {
    if (!info) return `- **Time:** ${time}\n- **Class:** No class`;

    return [
        `- **Time:** ${time}`,
        `- **Course:** ${[info.courseCode, info.courseName].filter(Boolean).join(" – ")}`,
        `- **Teacher:** ${info.teachers.join(", ") || NOT_LISTED}`,
        `- **Type:** ${info.type}`,
        `- **Room:** ${info.roomText || NOT_LISTED}`,
    ].join("\n");
};

const formatDay = (day: string, classes: TimetableClass[]): string => {
    const blocks = PERIOD_TIMES.flatMap((time, index) => {
        const period = index + 1;
        const info = classes.find(item => item.day === day && item.period === period);
        const block = formatPeriod(time, info);
        return period === LAST_MORNING_PERIOD ? [block, LUNCH_BREAK] : [block];
    });
    return [`## ${day}`, ...blocks].join("\n\n");
};

export const toTimetableMarkdown = (
    section: TimetableSection,
    academicYear: string,
    classes: TimetableClass[]
): string => {
    const header = [
        `# ${section.fullName} Timetable`,
        "",
        "University of Information Technology",
        `${academicYear} Academic Year | Semester ${section.semesterNumber} | ${section.yearTitle}`,
        ...(section.homeRoom ? [`Home room: ${section.homeRoom}`] : []),
    ].join("\n");

    return [header, ...DAYS.map(day => formatDay(day, classes))].join("\n\n");
};
