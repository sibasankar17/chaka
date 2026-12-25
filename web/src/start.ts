import { mount } from "svelte";
import "./ui/styles/base.css";
import "./ui/styles/play.css";
import App from "./ui/App.svelte";
import { startEvent } from "./game/event.svelte";
import { startFlow } from "./game/flow.svelte";
import { startHelp } from "./game/help.svelte";
import { startWinks } from "./game/play.svelte";
import { startStories } from "./game/story.svelte";
import { startSound } from "./services/audio";
import { library } from "./services/library.svelte";

startFlow(); if (ON_TOGETHER) startEvent();          // first what is on show, so that nothing flashes up
mount(App, { target: document.body });
startStories(); startHelp(); startWinks(); startSound(); void library.start();
