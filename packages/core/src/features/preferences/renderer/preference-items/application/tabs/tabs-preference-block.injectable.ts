/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { getInjectable } from "@ogre-tools/injectable";
import { preferenceItemInjectionToken } from "../../preference-item-injection-token";
import { TabsPreferences } from "./tabs-preferences";

const tabsPreferenceBlockInjectable = getInjectable({
  id: "tabs-preference-item",

  instantiate: () => ({
    kind: "block" as const,
    id: "tabs",
    parentId: "application-page",
    orderNumber: 35,
    Component: TabsPreferences,
  }),

  injectionToken: preferenceItemInjectionToken,
});

export default tabsPreferenceBlockInjectable;
