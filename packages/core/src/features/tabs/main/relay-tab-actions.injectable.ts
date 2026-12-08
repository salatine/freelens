/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { getMessageChannelListenerInjectable, sendMessageToChannelInjectionToken } from "@freelensapp/messaging";
import { tabActionToMainChannel, tabActionToRendererChannel } from "../common/channels";

const relayTabActionsInjectable = getMessageChannelListenerInjectable({
  id: "relay-tab-actions",
  channel: tabActionToMainChannel,
  getHandler: (di) => {
    const sendMessageToChannel = di.inject(sendMessageToChannelInjectionToken);

    return (payload) => {
      sendMessageToChannel(tabActionToRendererChannel, payload);
    };
  },
});

export default relayTabActionsInjectable;
