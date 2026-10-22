import { registerGateWorker } from "@nationaldesignstudio/rampart-edge/worker";

registerGateWorker(self as unknown as Parameters<typeof registerGateWorker>[0]);
