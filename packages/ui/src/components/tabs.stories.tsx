import preview from "../../.storybook/preview";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./tabs";

const meta = preview.meta({
  title: "Primitives/Tabs",
  component: Tabs,
  parameters: { layout: "centered" },
  tags: ["autodocs"],
});

export const SettingsTabs = meta.story({
  render: () => (
    <Tabs defaultValue="general">
      <TabsList>
        <TabsTrigger value="general">General</TabsTrigger>
        <TabsTrigger value="appearance">Appearance</TabsTrigger>
        <TabsTrigger value="photo-wall">Photo wall</TabsTrigger>
        <TabsTrigger value="moderation">Moderation</TabsTrigger>
        <TabsTrigger value="collaborators">Collaborators</TabsTrigger>
      </TabsList>
      <TabsContent value="general" className="glass rounded-2xl p-6">Name, date, type and locale.</TabsContent>
      <TabsContent value="appearance" className="glass rounded-2xl p-6">Colours, backgrounds and logo.</TabsContent>
      <TabsContent value="photo-wall" className="glass rounded-2xl p-6">Speed, sound, captions and QR.</TabsContent>
      <TabsContent value="moderation" className="glass rounded-2xl p-6">Approval and allowed types.</TabsContent>
      <TabsContent value="collaborators" className="glass rounded-2xl p-6">Invite and remove editors.</TabsContent>
    </Tabs>
  ),
});
