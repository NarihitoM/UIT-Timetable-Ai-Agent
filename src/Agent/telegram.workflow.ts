import { START, END, StateGraph } from "@langchain/langgraph";
import Telegramagentstate from "./telegram.state.ts";
import { HumanMessage, SystemMessage, BaseMessage, AIMessage } from "@langchain/core/messages";
import { submodel } from "./telegram.model.ts";
import { getSectionAgentPrompt, getTimeContextPrompt } from "../prompt/systemprompt.ts";
import { MODEL_RETRY_ATTEMPTS, MODEL_RETRY_BASE_MS } from "../constants.ts";

// Nothing puts a SystemMessage into state, and the history loaded from the database
// only ever holds human and ai turns, so the clock is always read fresh here.
function timeMessage(): SystemMessage {
    return new SystemMessage(getTimeContextPrompt(new Date()));
}

// Earlier turns loaded from the database, without the message being answered right now
function priorTurns(messages: BaseMessage[]): BaseMessage[] {
    return messages.filter(m => !(m instanceof SystemMessage)).slice(0, -1);
}

const CONNECTION_ERROR_CODES = ["ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN", "ECONNRESET", "ETIMEDOUT", "EPIPE"];

// A dead socket or unresolvable host will not heal within a webhook's lifetime, so
// retrying it only burns the time we have left. Rate limits and 5xx are worth another go.
export function isConnectionError(err: unknown): boolean {
    const code = (err as { code?: string })?.code;
    if (code && CONNECTION_ERROR_CODES.includes(code)) return true;

    const message = (err as { message?: string })?.message?.toLowerCase() ?? "";
    return message.includes("fetch failed") || message.includes("network");
}

export async function invokeWithRetry(
    messages: BaseMessage[],
    attempts = MODEL_RETRY_ATTEMPTS
): Promise<AIMessage> {
    let lastError: unknown;

    for (let attempt = 1; attempt <= attempts; attempt++) {
        try {
            return await submodel.invoke(messages) as AIMessage;
        } catch (err) {
            lastError = err;

            if (isConnectionError(err)) {
                console.error("[retry] connection error, not retrying:", err);
                throw err;
            }

            if (attempt < attempts) {
                const backoff = MODEL_RETRY_BASE_MS * attempt;
                console.error(`[retry] attempt ${attempt}/${attempts} failed, retrying in ${backoff}ms:`, err);
                await new Promise(r => setTimeout(r, backoff));
            }
        }
    }

    throw lastError;
}

async function sectionAgent({ messages, section, timetable }: typeof Telegramagentstate.State) {
    const last = messages.filter((m): m is HumanMessage => m instanceof HumanMessage).at(-1);
    const text = (last?.content as string) || "";
    const query = text.replace(/\/\w+(?:@\w+)?/, "").trim() || "Show my next class";
    const timeMsg = timeMessage();

    console.log(`[${section}] Query: "${query}"`);
    console.log(`[${section}] Time context:`, timeMsg.content);

    try {
        // The clock goes after the history on purpose. Older turns carry their own
        // dated header, and whichever date the model sees last is the one it copies.
        const response = await invokeWithRetry([
            new SystemMessage(getSectionAgentPrompt(section, timetable)),
            ...priorTurns(messages),
            timeMsg,
            new HumanMessage(query)
        ]);

        console.log(`[${section}] Got response, length:`, (response.content as string)?.length);
        return { messages: [response] };
    } catch (err) {
        console.error(`[${section}] submodel.invoke failed:`, err);
        return { messages: [new AIMessage(`Failed to query timetable for ${section}. Please try again.`)] };
    }
}

const TelegramTimetableagent = new StateGraph(Telegramagentstate)
    .addNode("section_agent", sectionAgent)
    .addEdge(START, "section_agent")
    .addEdge("section_agent", END)
    .compile();

export default TelegramTimetableagent;

export function extractFinalAnswer(result: { messages: BaseMessage[] }): string {
    const last = result.messages.at(-1);
    // If nothing ever ran, the only message left is the original HumanMessage,
    // so don't echo it back as an answer.
    if (!last || last instanceof HumanMessage) {
        return "Sorry, I couldn't process that request.";
    }
    return typeof last.content === "string" ? last.content : JSON.stringify(last.content);
}