import LZString from "lz-string";
import type { CareerSave } from "../types";

self.onmessage = (event: MessageEvent<CareerSave[]>) => {
  const updatedAt = new Date().toISOString();
  const payload = JSON.stringify(
    event.data.map((save) => ({ ...save, updatedAt })),
  );
  self.postMessage("lz:" + LZString.compressToBase64(payload));
};
