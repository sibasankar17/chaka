import { mount } from "svelte";
import { quiz } from "../handed";
import { line } from "./desk.svelte";
import Organiser from "./Organiser.svelte";
import "./organiser.css";

document.title = `${quiz.title} · Organiser`;
document.documentElement.style.setProperty("--page", quiz.page.colour);
// names and villages are in the quiz's script: its own font helps out where the phone has none
for (const f of quiz.page.preload) new FontFace("quiz", `url(${JSON.stringify(new URL(f, document.baseURI).href)})`).load().then(x => document.fonts.add(x), () => {});
if (ON_TOGETHER) { mount(Organiser, { target: document.body }); line.start(); }
else document.body.textContent = "This quiz is played alone. It has no organiser.";
if (ON_HOOKS) Object.defineProperty(window, "data", { get: () => line.data });
