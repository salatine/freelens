/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { getRandomIdInjectionToken } from "@freelensapp/random";
import { getInjectable } from "@ogre-tools/injectable";

const getRandomTabIdInjectable = getInjectable({
  id: "get-random-tab-id",
  instantiate: (di) => di.inject(getRandomIdInjectionToken),
});

export default getRandomTabIdInjectable;
