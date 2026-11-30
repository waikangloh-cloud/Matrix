import type { ImagePickerAsset } from 'expo-image-picker';

// On a phone the picked photo is already a file, so its address can be kept as it is.
// (Browsers use keep-photo.web.ts instead.)
export async function keepPhoto(asset: ImagePickerAsset): Promise<string> {
  return asset.uri;
}
