/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { getRandomIdInjectionToken } from "@freelensapp/random";
import { getInjectable } from "@ogre-tools/injectable";
import tabsStateInjectable from "./state.injectable";
import { TabsStore } from "./tabs-store";

const tabsStoreInjectable = getInjectable({
  id: "tabs-store",
  instantiate: (di) => new TabsStore(di.inject(tabsStateInjectable), di.inject(getRandomIdInjectionToken)),
});

export default tabsStoreInjectable;
