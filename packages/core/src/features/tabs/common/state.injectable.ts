/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { getInjectable } from "@ogre-tools/injectable";
import { observable } from "mobx";

import type { IObservableArray, IObservableValue, ObservableMap } from "mobx";

import type { AppTab, ClosedTabEntry } from "./types";

export interface TabsState {
  readonly tabs: IObservableArray<AppTab>;
  readonly activeTabId: IObservableValue<string | null>;
  readonly closedTabs: IObservableArray<ClosedTabEntry>;
  readonly lastActiveTabByCluster: ObservableMap<string, string>;
}

const tabsStateInjectable = getInjectable({
  id: "tabs-state",
  instantiate: (): TabsState => ({
    tabs: observable.array<AppTab>(),
    activeTabId: observable.box<string | null>(null),
    closedTabs: observable.array<ClosedTabEntry>(),
    lastActiveTabByCluster: observable.map<string, string>(),
  }),
});

export default tabsStateInjectable;
