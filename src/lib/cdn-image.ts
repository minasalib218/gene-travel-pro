import images from "./cdn-images.json";

export function cdnImage(path: string): string | undefined {
  if (!Object.prototype.hasOwnProperty.call(images, path)) return;
  return images[path as keyof typeof images];
}
