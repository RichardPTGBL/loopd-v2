import preview from "../../.storybook/preview";
import { Badge } from "./badge";
import { Button } from "./button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "./card";

const meta = preview.meta({
  title: "Primitives/Card",
  component: Card,
  parameters: { layout: "centered" },
  tags: ["autodocs"],
});

export const Default = meta.story({
  render: () => (
    <Card className="w-96">
      <CardHeader>
        <CardTitle>Maya and Dev's wedding</CardTitle>
        <CardDescription>Ends 14 Sep 2027</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex gap-2">
          <Badge variant="pro">Pro</Badge>
          <Badge>248 items</Badge>
        </div>
      </CardContent>
      <CardFooter>
        <Button size="sm">Open event</Button>
      </CardFooter>
    </Card>
  ),
});

export const Interactive = meta.story({
  render: () => (
    <Card interactive className="w-96">
      <CardTitle>Hover to lift</CardTitle>
      <CardDescription>Interactive cards rise two pixels and deepen their shadow.</CardDescription>
    </Card>
  ),
});
