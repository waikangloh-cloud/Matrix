import type { ImagePickerAsset } from 'expo-image-picker';

// A browser forgets a picked photo after a reload and has little storage space,
// so save a smaller copy of the picture itself.
const LONGEST_SIDE = 1000;

export async function keepPhoto(asset: ImagePickerAsset): Promise<string> {
  if (!asset.file) return asset.uri;

  const picture = await createImageBitmap(asset.file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, LONGEST_SIDE / Math.max(picture.width, picture.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);

  const context = canvas.getContext('2d');
  if (!context) throw new Error('Could not draw the photo.');
  context.fillStyle = '#ffffff'; // see-through pictures get a white background
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();

  return canvas.toDataURL('image/jpeg', 0.7);
}
