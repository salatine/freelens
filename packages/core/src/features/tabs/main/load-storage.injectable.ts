/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { onLoadOfApplicationInjectionToken } from "@freelensapp/application";
import { getInjectable } from "@ogre-tools/injectable";
import setupSyncingOfGeneralCatalogEntitiesInjectable from "../../../main/start-main-application/runnables/setup-syncing-of-general-catalog-entities.injectable";
import tabsPersistentStorageInjectable from "../common/storage.injectable";

const loadTabsStorageInjectable = getInjectable({
  id: "load-tabs-storage",
  instantiate: (di) => ({
    run: () => {
      const storage = di.inject(tabsPersistentStorageInjectable);

      storage.loadAndStartSyncing();
    },
    runAfter: setupSyncingOfGeneralCatalogEntitiesInjectable,
  }),
  injectionToken: onLoadOfApplicationInjectionToken,
});

export default loadTabsStorageInjectable;
