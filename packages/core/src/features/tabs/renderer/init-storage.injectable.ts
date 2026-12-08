/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { getInjectable } from "@ogre-tools/injectable";
import { beforeFrameStartsSecondInjectionToken } from "../../../renderer/before-frame-starts/tokens";
import initClusterStoreInjectable from "../../cluster/storage/renderer/init.injectable";
import tabsPersistentStorageInjectable from "../common/storage.injectable";

const loadTabsStorageRendererInjectable = getInjectable({
  id: "load-tabs-storage-renderer",
  instantiate: (di) => ({
    run: () => {
      const storage = di.inject(tabsPersistentStorageInjectable);

      storage.loadAndStartSyncing();
    },
    runAfter: initClusterStoreInjectable,
  }),
  injectionToken: beforeFrameStartsSecondInjectionToken,
});

export default loadTabsStorageRendererInjectable;
