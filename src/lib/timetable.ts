import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

export interface TimetableSection {
    id: string;
    command: string;
    yearOfStudy: string;
    yearTitle: string;
    semesterNumber: number;
    code: string;
    fullName: string;
    homeRoom: string | null;
    isPublished: boolean;
}

export interface ActiveTerm {
    academicYear: string;
    isPaused: boolean;
    pauseMessage: string;
    sections: TimetableSection[];
}

export interface TimetableClass {
    day: string;
    period: number;
    courseCode: string;
    courseName: string;
    type: string;
    roomText: string | null;
    teachers: string[];
}

const connectionString = `${process.env.TIMETABLE_DATABASE_URL || process.env.DATABASE_URL}`;
const timetableDb = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

const applyScheduledSwitch = async (): Promise<void> => {
    try {
        await timetableDb.$queryRaw`SELECT "dashboard"."apply_scheduled_switch"()`;
    } catch (err) {
        console.error("Checking for a scheduled half switch failed:", err);
    }
};

export const getActiveTerm = async (): Promise<ActiveTerm> => {
    await applyScheduledSwitch();
    const [term] = await timetableDb.$queryRaw<ActiveTerm[]>`
        SELECT
            settings."activeAcademicYear" AS "academicYear",
            settings."isPaused",
            settings."pauseMessage",
            COALESCE((
                SELECT json_agg(json_build_object(
                    'id', section."id",
                    'command', section."command",
                    'yearOfStudy', section."yearOfStudy",
                    'yearTitle', section."yearTitle",
                    'semesterNumber', section."semesterNumber",
                    'code', section."code",
                    'fullName', section."fullName",
                    'homeRoom', section."homeRoom",
                    'isPublished', section."hasPublishedTimetable"
                ) ORDER BY section."yearOfStudy" = 'Master', section."semesterNumber", section."position")
                FROM "dashboard"."Section" section
                WHERE section."academicYear" = settings."activeAcademicYear"
                    AND section."half" = settings."activeHalf"
            ), '[]'::json) AS "sections"
        FROM "dashboard"."BotSettings" settings
        WHERE settings."id" = 1
    `;
    if (!term) throw new Error("The bot settings are missing from the database.");
    return term;
};

export const getPublishedClasses = async (sectionId: string): Promise<TimetableClass[]> =>
    timetableDb.$queryRaw<TimetableClass[]>`
        SELECT
            slot."day"::text AS "day",
            slot."period",
            course."code" AS "courseCode",
            course."name" AS "courseName",
            slot."type",
            slot."roomText",
            COALESCE((
                SELECT json_agg(teacher."name" ORDER BY link."position")
                FROM "dashboard"."ClassSlotTeacher" link
                JOIN "dashboard"."Teacher" teacher ON teacher."id" = link."teacherId"
                WHERE link."classSlotId" = slot."id"
            ), '[]'::json) AS "teachers"
        FROM "dashboard"."ClassSlot" slot
        JOIN "dashboard"."Course" course ON course."id" = slot."courseId"
        WHERE slot."sectionId" = ${sectionId} AND slot."state" = 'PUBLISHED'
    `;
