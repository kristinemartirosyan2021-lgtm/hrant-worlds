/** Հեռախոսի մեծ նկարը փոքրացնում է՝ առավելագույնը 1280 կետ, JPEG։ Տեղի (GPS) տվյալներն էլ են ջնջվում։ */
export async function shrinkImage(file) {
  const bitmap = await createImageBitmap(file);
  const k = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * k);
  canvas.height = Math.round(bitmap.height * k);
  const c = canvas.getContext('2d');
  c.fillStyle = '#fff'; // թափանցիկ PNG-ն սև չդառնա
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('image'))), 'image/jpeg', 0.82);
  });
}

/** QR-ի պարունակությունը նկարից կամ ''։ Նկարը հեռախոսից դուրս չի գալիս։ */
export async function readQR(file) {
  const { default: jsQR } = await import('jsqr');
  const bitmap = await createImageBitmap(file);
  // Մեծ էկրանի նկարը երբեմն կարդացվում է միայն փոքրացված
  for (const size of [1600, 800, 400]) {
    const k = Math.min(1, size / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * k);
    canvas.height = Math.round(bitmap.height * k);
    const c = canvas.getContext('2d');
    c.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const found = jsQR(c.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
    if (found?.data) return found.data;
  }
  return '';
}
