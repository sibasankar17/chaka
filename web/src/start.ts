import { mount } from "svelte";
import "./ui/styles/base.css";
import "./ui/styles/play.css";
import App from "./ui/App.svelte";
import { startEvent } from "./game/event.svelte";
import { startFlow } from "./game/flow.svelte";
import { startHelp } from "./game/help.svelte";
import { startStories } from "./game/story.svelte";
import { startHooks } from "./game/testhooks";
import { startSound } from "./services/audio";
import { library } from "./services/library.svelte";

if (ON_HOOKS) startHooks();
startFlow(); if (ON_TOGETHER) startEvent();          // first what is on show, so that nothing flashes up
mount(App, { target: document.body });
startStories(); startHelp(); startSound(); void library.start();
