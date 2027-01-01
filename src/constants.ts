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
