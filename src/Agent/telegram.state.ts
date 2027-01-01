import { BaseMessage } from "@langchain/core/messages";
import { Annotation } from "@langchain/langgraph";

const Telegramagentstate = Annotation.Root({
    messages: Annotation<BaseMessage[]>({
        reducer: (x, y) => x.concat(y),
        default: () => []
    }),
    section: Annotation<string>,
    timetable: Annotation<string>,
})

export default Telegramagentstate;
