import "./styles.css";
import { readRailCollapsed, readThemeMode } from "@jfalava/ui-effect-ui/preferences";
import { Effect, Layer } from "effect";
import { BrowserHost } from "effect/ui/html";

import { App } from "./App.ts";
import { showAddress } from "./navigate.ts";
import { sectionOfAddress } from "./sections.ts";

const root = document.getElementById("root");
if (root === null) {
  throw new Error("index.html has no #root element to mount the page into");
}

// The head's inline script already painted the colour mode; the root keeps it and the rail, and
// the first tab shows the section the address names, which an old `#hash` address may name.
const section = sectionOfAddress(window.location);
showAddress(section);
const props = { theme: readThemeMode(), isRailCollapsed: readRailCollapsed(), section };

Layer.suspend(() => BrowserHost.mount(App, props, root)).pipe(Layer.launch, Effect.runFork);
