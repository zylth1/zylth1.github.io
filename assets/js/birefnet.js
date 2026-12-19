// ===== "Best" background removal: BiRefNet lite (MIT), running in the browser =====
const LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.5';
const MODEL = 'studioludens/birefnet-lite-512';
const REVISION = '962e67969ec6acec9c19fab76acee4f5e22e990c'; // pinned, so the model cannot change under us

let loaded;

function load(progress) {
  loaded ??= (async () => {
    const t = await import(LIB);
    // run the model in a worker, so the page keeps responding while it computes
    t.env.backends.onnx.wasm.proxy = true;
    const files = {};
    // CPU on purpose: on WebGPU this model returned an empty mask when tested
    const options = {
      revision: REVISION,
      device: 'wasm',
      dtype: 'fp16',
      session_options: { enableCpuMemArena: false, enableMemPattern: false },
      progress_callback: p => {
        if (p.status !== 'progress' || !p.file.endsWith('.onnx')) return;
        files[p.file] = p;
        progress('fetch', p.loaded, p.total);
      },
    };
    const model = await t.AutoModel.from_pretrained(MODEL, options);
    const processor = await t.AutoProcessor.from_pretrained(MODEL, { revision: REVISION });
    return { t, model, processor };
  })().catch(e => { loaded = null; throw e; });
  return loaded;
}

// Returns the photo as an ImageBitmap with the background made transparent.
export async function removeBackgroundBest(file, progress) {
  const { t, model, processor } = await load(progress);
  progress('compute', 1, 2);
  const photo = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = photo.width;
  canvas.height = photo.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(photo, 0, 0);
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);

  const { pixel_values } = await processor(new t.RawImage(img.data.slice(), canvas.width, canvas.height, 4).rgb());
  const { output_image } = await model({ input_image: pixel_values });
  const mask = await t.RawImage.fromTensor(output_image[0].sigmoid().mul(255).to('uint8')).resize(canvas.width, canvas.height);

  for (let p = 0; p < mask.data.length; p++) img.data[p * 4 + 3] = mask.data[p] * img.data[p * 4 + 3] / 255;
  return createImageBitmap(img);
}
