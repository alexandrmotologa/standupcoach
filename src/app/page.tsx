import { SpeakingStudio } from "@/components/SpeakingStudio";
import { SEED_SCENARIOS } from "@/lib/scenarios";

export default function HomePage() {
  return <SpeakingStudio initialScenarios={SEED_SCENARIOS} />;
}
