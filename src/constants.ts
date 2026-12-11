export interface SectionDef {
    key: string;
    file: string;
    command: string;
    aliases?: string[];
}

// Single source of truth for every timetable section: its internal key, its data
// file, its Telegram command, and any bare-word aliases the supervisor should match.
export const SECTIONS: SectionDef[] = [
    { key: "Sem1A", file: "Sem1A.md", command: "/sem1_a", aliases: ["sem1a"] },
    { key: "Sem1B", file: "Sem1B.md", command: "/sem1_b", aliases: ["sem1b"] },
    { key: "Sem1C", file: "Sem1C.md", command: "/sem1_c", aliases: ["sem1c"] },
    { key: "Sem1D", file: "Sem1D.md", command: "/sem1_d", aliases: ["sem1d"] },
    { key: "Sem1E", file: "Sem1E.md", command: "/sem1_e", aliases: ["sem1e"] },
    { key: "Sem3A", file: "Sem3A.md", command: "/sem3_a", aliases: ["sem3a"] },
    { key: "Sem3B", file: "Sem3B.md", command: "/sem3_b", aliases: ["sem3b"] },
    { key: "Sem3C", file: "Sem3C.md", command: "/sem3_c", aliases: ["sem3c"] },
    { key: "Sem3D", file: "Sem3D.md", command: "/sem3_d", aliases: ["sem3d"] },
    { key: "Sem3E", file: "Sem3E.md", command: "/sem3_e", aliases: ["sem3e"] },
    { key: "Sem5SE", file: "Sem5_SE.md", command: "/sem5_se", aliases: ["sem5se"] },
    { key: "Sem5KE", file: "Sem5_KE.md", command: "/sem5_ke", aliases: ["sem5ke"] },
    { key: "Sem5BIS", file: "Sem5_BIS.md", command: "/sem5_bis", aliases: ["sem5bis"] },
    { key: "Sem5HPC", file: "Sem5_HPC.md", command: "/sem5_hpc", aliases: ["sem5hpc"] },
    { key: "Sem5CN", file: "Sem5_CN.md", command: "/sem5_cn", aliases: ["sem5cn"] },
    { key: "Sem5CSec", file: "Sem5_CSec.md", command: "/sem5_csec", aliases: ["sem5csec"] },
    { key: "Sem5ES", file: "Sem5_ES.md", command: "/sem5_es", aliases: ["sem5es"] },
    { key: "Sem7SE", file: "Sem7_SE.md", command: "/sem7_se", aliases: ["sem7se"] },
    { key: "Sem7KE", file: "Sem7_KE.md", command: "/sem7_ke", aliases: ["sem7ke"] },
    { key: "Sem7BIS", file: "Sem7_BIS.md", command: "/sem7_bis", aliases: ["sem7bis"] },
    { key: "Sem7HPC", file: "Sem7_HPC.md", command: "/sem7_hpc", aliases: ["sem7hpc"] },
    { key: "Sem7CN", file: "Sem7_CN.md", command: "/sem7_cn", aliases: ["sem7cn"] },
    { key: "Sem7CSec", file: "Sem7_CSec.md", command: "/sem7_csec", aliases: ["sem7csec"] },
    { key: "Sem9SE", file: "Sem9_SE.md", command: "/sem9_se", aliases: ["sem9se"] },
    { key: "Sem9KE", file: "Sem9_KE.md", command: "/sem9_ke", aliases: ["sem9ke"] },
    { key: "Sem9BIS", file: "Sem9_BIS.md", command: "/sem9_bis", aliases: ["sem9bis"] },
    { key: "Sem9HPC", file: "Sem9_HPC.md", command: "/sem9_hpc", aliases: ["sem9hpc"] },
    { key: "Sem9CN", file: "Sem9_CN.md", command: "/sem9_cn", aliases: ["sem9cn"] },
    { key: "Sem9CSec", file: "Sem9_CSec.md", command: "/sem9_csec", aliases: ["sem9csec"] },
    { key: "Sem9ES", file: "Sem9_ES.md", command: "/sem9_es", aliases: ["sem9es"] },
    { key: "MasterY1", file: "Master_Y1.md", command: "/master", aliases: ["master1"] },
];

export const FILE_NAMES: Record<string, string> = Object.fromEntries(
    SECTIONS.map(s => [s.key, s.file])
);

export function sectionMatchPattern(s: SectionDef): RegExp {
    const tokens = [s.command.replace(/^\//, ""), ...(s.aliases ?? [])];
    return new RegExp(tokens.join("|"), "i");
}

export const DATA_DIR = "src/data";
export const RATE_LIMIT_SECONDS = 30;
export const MODEL_RETRY_ATTEMPTS = 3;
export const MODEL_RETRY_BASE_MS = 300;
export const TYPING_REFRESH_MS = 4000;

const TROLL_BUCKET = "https://dghwvwnzbspxjhxruvij.supabase.co/storage/v1/object/public/Troll";

export const TROLL_IMAGE_BATCHES = [
    [
        `${TROLL_BUCKET}/AHP.jpg`,
        `${TROLL_BUCKET}/Mr%20AHP.jpg`,
        `${TROLL_BUCKET}/Mr%20Mr%20Son.jpg`,
        `${TROLL_BUCKET}/AhpSave.jpg`
    ],
    [
        `${TROLL_BUCKET}/AhpCrying.jpg`,
        `${TROLL_BUCKET}/AhpEating.jpg`,
        `${TROLL_BUCKET}/Ahpmock.jpg`
    ]
];
