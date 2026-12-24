// The first photo of every event in the "On stage" list on the homepage, on one sheet for Js/event-ring-3d.js.
// scripts/bake-art.mjs saves it as Assets/events.webp. Run that after changing the list.
export const COLUMNS = 4;
export async function bake(photos, width, height) {
  const sheet = document.createElement('canvas');
  sheet.width = width * COLUMNS; sheet.height = height * Math.ceil(photos.length / COLUMNS);
  const c = sheet.getContext('2d');
  c.imageSmoothingQuality = 'high';
  for (const [i, src] of photos.entries()) {
    const image = new Image();
    image.src = '/' + src;
    await image.decode();
    // Fill the space, and trim what doesn't fit. Tall pictures are two photos in one, so keep the upper one.
    const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight), w = width / scale, h = height / scale;
    c.drawImage(image, (image.naturalWidth - w) / 2, image.naturalHeight > image.naturalWidth ? 0 : (image.naturalHeight - h) / 2, w, h, i % COLUMNS * width, Math.floor(i / COLUMNS) * height, width, height);
  }
  return sheet;
}
