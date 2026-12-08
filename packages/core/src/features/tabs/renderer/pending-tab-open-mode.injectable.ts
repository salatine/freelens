/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { getInjectable } from "@ogre-tools/injectable";

import type { TabOpenMode } from "../common/types";

export interface PendingTabOpenMode {
  set: (mode: TabOpenMode) => void;
  consume: () => TabOpenMode | undefined;
}

const pendingTabOpenModeInjectable = getInjectable({
  id: "pending-tab-open-mode",
  instantiate: (): PendingTabOpenMode => {
    let pendingMode: TabOpenMode | undefined;

    return {
      set: (mode) => {
        pendingMode = mode;
      },
      consume: () => {
        const mode = pendingMode;

        pendingMode = undefined;

        return mode;
      },
    };
  },
});

export default pendingTabOpenModeInjectable;
