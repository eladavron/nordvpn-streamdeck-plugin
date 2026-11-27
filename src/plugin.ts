import streamDeck from "@elgato/streamdeck";

import { PresetAction } from "./actions/preset";
import { ToggleAction } from "./actions/toggle";

streamDeck.logger.setLevel("info");

streamDeck.actions.registerAction(new ToggleAction());
streamDeck.actions.registerAction(new PresetAction());

streamDeck.connect();
