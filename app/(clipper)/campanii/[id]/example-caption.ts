// The example caption a clipper can fill in with one click. Pure code: the browser
// builds it and the test checks it against the same rules the review uses.

/** Names the artist and the track and carries the advertising mark, so `credits` and `ad_label` pass. */
export function exampleCaption(campaign: { artist_name: string | null; track_title: string | null }): string {
  const artist = campaign.artist_name?.trim();
  const track = campaign.track_title?.trim();
  const credits = [artist, track && "„" + track + "”"].filter(Boolean).join(" – ");
  return (credits ? credits + ". " : "") + "Trebuie să vezi asta! #ad";
}

/** Text the clipper typed is never replaced without a question. */
export function replacesTypedText(current: string, example: string): boolean {
  const typed = current.trim();
  return typed !== "" && typed !== example;
}
