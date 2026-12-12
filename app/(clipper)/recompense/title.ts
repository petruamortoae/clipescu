// Keep custom campaign titles as entered. Only localize the original demo reward.
export function rewardTitle(title: string): string {
  return title === "Abonament complet și meet and greet"
    ? "Abonament complet și întâlnire cu artistul"
    : title;
}
