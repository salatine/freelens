/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { getMessageChannelListenerInjectable, sendMessageToChannelInjectionToken } from "@freelensapp/messaging";
import { navigateClusterForTabToMainChannel, navigateClusterForTabToRendererChannel } from "../common/channels";

const relayClusterTabNavigationInjectable = getMessageChannelListenerInjectable({
  id: "relay-cluster-tab-navigation",
  channel: navigateClusterForTabToMainChannel,
  getHandler: (di) => {
    const sendMessageToChannel = di.inject(sendMessageToChannelInjectionToken);

    return (payload) => {
      sendMessageToChannel(navigateClusterForTabToRendererChannel, payload);
    };
  },
});

export default relayClusterTabNavigationInjectable;
