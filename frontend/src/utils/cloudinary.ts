export function buildCloudinaryUrl(publicId: string, width = 800): string {
  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
  if (!cloudName || cloudName === 'your_cloud_name') {
    return '';
  }
  return `https://res.cloudinary.com/${cloudName}/image/upload/w_${width},q_auto,f_auto/${publicId}`;
}
