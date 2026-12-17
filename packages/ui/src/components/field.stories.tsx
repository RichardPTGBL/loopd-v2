import preview from "../../.storybook/preview";
import { Field } from "./field";
import { Input } from "./input";
import { NativeSelect } from "./native-select";

const meta = preview.meta({
  title: "Primitives/Field",
  component: Field,
  parameters: { layout: "centered" },
  tags: ["autodocs"],
  decorators: [(Story) => <div className="glass flex w-96 flex-col gap-4 rounded-2xl p-6"><Story /></div>],
});

export const WithInput = meta.story({
  render: () => (
    <Field label="Given name">
      <Input defaultValue="Maya" />
    </Field>
  ),
});

export const WithHintAndSelect = meta.story({
  render: () => (
    <Field label="Diet" hint="Shown to the caterer.">
      <NativeSelect defaultValue="">
        <option value="">Choose</option>
        <option value="veg">Veg</option>
      </NativeSelect>
    </Field>
  ),
});
