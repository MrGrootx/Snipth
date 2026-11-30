import { RPCHandler } from "@orpc/server/message-port";
import type { IpcContext } from "./context";
import { router } from "./router";

export const rpcHandler = new RPCHandler<IpcContext>(router);
