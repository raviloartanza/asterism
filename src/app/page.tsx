import { FoldedPaper } from "./folded-paper";
import { Stage } from "./stage";

export default function Page() {
  return <Stage paper={<FoldedPaper />} />;
}
