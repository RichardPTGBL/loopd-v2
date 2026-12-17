import preview from "../.storybook/preview";

const colours = [
  ["bg-primary", "Primary"],
  ["bg-destructive", "Destructive"],
  ["bg-status-live", "Status live"],
  ["bg-status-attention", "Status attention"],
  ["bg-status-info", "Status info"],
  ["bg-plan-pro", "Plan pro"],
  ["bg-foreground", "Foreground"],
  ["bg-muted-foreground", "Muted foreground"],
] as const;

function Tokens() {
  return (
    <div className="bg-aurora min-h-screen p-8">
      <div className="mx-auto flex max-w-5xl flex-col gap-8">
        <section className="glass flex flex-col gap-4 rounded-2xl p-8">
          <h1 className="text-5xl font-bold">Photos in the glow</h1>
          <p className="text-muted-foreground max-w-xl">
            Body text on glass. Hints use the muted foreground. Sora for display, Manrope for body.
          </p>
          <p dir="rtl" className="max-w-xl">يرفع الضيوف صورهم ويشاهدونها على الجدار فوراً.</p>
        </section>
        <section className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {colours.map(([cls, name]) => (
            <div key={name} className="glass flex flex-col gap-3 rounded-2xl p-4">
              <div className={`${cls} h-16 rounded-lg`} />
              <span className="text-sm font-semibold">{name}</span>
            </div>
          ))}
        </section>
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="glass rounded-2xl p-6">glass</div>
          <div className="glass-strong rounded-2xl p-6">glass-strong</div>
        </section>
      </div>
    </div>
  );
}

const meta = preview.meta({
  title: "Foundations/Tokens",
  component: Tokens,
  parameters: { layout: "fullscreen" },
});

export const Default = meta.story({});
