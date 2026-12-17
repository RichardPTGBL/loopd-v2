import preview from "../../.storybook/preview";
import { UploadDropzone } from "./upload-dropzone";

const meta = preview.meta({
  title: "Loopd/UploadDropzone",
  component: UploadDropzone,
  parameters: { layout: "padded" },
  tags: ["autodocs"],
  args: {
    title: "Pick photos or videos",
    hint: "Click to browse, or drop files here",
    accept: "image/*,video/*",
    onFiles: () => {},
  },
  decorators: [(Story) => <div className="max-w-lg"><Story /></div>],
});

export const Idle = meta.story({});
export const Uploading = meta.story({ args: { progress: 60, disabled: true } });
export const ErrorState = meta.story({ args: { error: "That file is too large. The limit is 200 MB." } });
export const Disabled = meta.story({ args: { disabled: true } });
export const Mobile390 = meta.story({ globals: { viewport: { value: "mobile1", isRotated: false } } });
export const ArabicRtl = meta.story({
  globals: { direction: "rtl" },
  args: { title: "اختر صورًا أو مقاطع فيديو", hint: "انقر للتصفح أو أفلت الملفات هنا" },
});
