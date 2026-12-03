import "./style.css";
import { App, randomSeed } from "./ui/app";

const param = new URLSearchParams(location.search).get("seed");
const seed = param !== null && /^\d+$/.test(param) ? Number(param) >>> 0 : randomSeed();

const app = new App(document.querySelector<HTMLElement>("#app")!, seed);
// Handy in the console while developing: __bubble.game
(window as unknown as { __bubble: App }).__bubble = app;
