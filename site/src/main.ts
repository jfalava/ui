import "./styles.css";
import { readRailCollapsed, readThemeMode } from "@jfalava/ui-effect-ui/preferences";
import { activePane } from "@jfalava/ui-effect-ui/workspace";
import { Effect, Layer } from "effect";
import { BrowserHost } from "effect/ui/html";

import { App } from "./App.ts";
import { showAddress } from "./navigate.ts";
import { readWorkspace } from "./workspace.ts";

const root = document.getElementById("root");
if (root === null) {
  throw new Error("index.html has no #root element to mount the page into");
}

const workspace = readWorkspace(window.location);
showAddress(activePane(workspace.set).section);
const props = { theme: readThemeMode(), isRailCollapsed: readRailCollapsed(), ...workspace };

Layer.suspend(() => BrowserHost.mount(App, props, root)).pipe(Layer.launch, Effect.runFork);
