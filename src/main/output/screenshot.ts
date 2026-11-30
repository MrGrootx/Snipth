import type { NativeImage } from "electron";
import { nativeImage } from "electron";

const PNG_DATA_URL_PREFIX = "data:image/png;base64,";


export class Screenshot {
  #image: NativeImage | null;
  #png: Buffer | null;

  private constructor(image: NativeImage | null, png: Buffer | null) {
    this.#image = image;
    this.#png = png;
  }

  static fromImage(image: NativeImage) {
    return new Screenshot(image, null);
  }

  static fromPng(png: Buffer) {
    return new Screenshot(null, png);
  }

  static fromPngDataUrl(dataUrl: string) {
    if (!dataUrl.startsWith(PNG_DATA_URL_PREFIX)) {
      return Screenshot.fromImage(nativeImage.createFromDataURL(dataUrl));
    }
    return Screenshot.fromPng(
      Buffer.from(dataUrl.slice(PNG_DATA_URL_PREFIX.length), "base64")
    );
  }

  get image(): NativeImage {
    this.#image ??= nativeImage.createFromBuffer(this.#png ?? Buffer.alloc(0));
    return this.#image;
  }

  get png(): Buffer {
    this.#png ??= this.image.toPNG();
    return this.#png;
  }

  get dataUrl() {
    return `${PNG_DATA_URL_PREFIX}${this.png.toString("base64")}`;
  }
}
