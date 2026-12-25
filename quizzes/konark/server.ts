// The server of the Konark quiz: the framework's event server with this quiz's questions.
import front, { EventServer, serverQuiz, type Env } from "../../server/src/index";
import questions from "./questions.md";
import file from "./quiz";

const quiz = serverQuiz(questions, file);
export class Game extends EventServer { constructor(ctx: DurableObjectState, env: Env) { super(ctx, env, quiz); } }
export default front;
