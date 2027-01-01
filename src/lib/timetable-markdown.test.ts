import { describe, it, expect } from "vitest";
import { toTimetableMarkdown } from "./timetable-markdown.ts";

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

describe("toTimetableMarkdown", () => {
    const markdown = toTimetableMarkdown(section, "2026-2027", [
        { day: "MONDAY", period: 1, courseCode: "CS-3115", courseName: "Analysis of Algorithms", type: "L", roomText: "322", teachers: ["Daw Laet Laet Lin", "Dr. Win Win Thant"] },
        { day: "MONDAY", period: 4, courseCode: "", courseName: "Orientation Course", type: "Orientation", roomText: null, teachers: [] },
    ]);

    it("writes a class with its teachers and room", () => {
        expect(markdown).toContain("- **Time:** 08:30 – 09:30\n- **Course:** CS-3115 – Analysis of Algorithms\n- **Teacher:** Daw Laet Laet Lin, Dr. Win Win Thant\n- **Type:** L\n- **Room:** 322");
    });

    it("marks missing details and free periods", () => {
        expect(markdown).toContain("- **Course:** Orientation Course\n- **Teacher:** Not listed\n- **Type:** Orientation\n- **Room:** Not listed");
        expect(markdown.match(/No class/g)).toHaveLength(28);
    });

    it("keeps the five days and the lunch break", () => {
        expect(markdown.match(/^## /gm)).toHaveLength(5);
        expect(markdown.match(/11:50 – 12:40 Lunch Break/g)).toHaveLength(5);
    });
});
