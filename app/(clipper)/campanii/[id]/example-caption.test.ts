import assert from "node:assert/strict";
import { test } from "node:test";
import { checkAdLabel, checkCredits } from "@/lib/review/rules";
import { exampleCaption, replacesTypedText } from "./example-caption";

test("the example names the artist and the track and carries the advertising mark", () => {
  for (const [artist_name, track_title] of [
    ["NOVA", "Miez de noapte"], ["Ștefan Bănică", "Îți dau #1"], ["NOVA", null], ["NOVA", "  "],
    ["  Carla's Dreams ", " Sub pielea mea (#eroina) "], ["B.U.G. Mafia", "Să cânte trompetele"],
    ["AC/DC", "T.N.T."], ["3 Sud Est", "Amintirile"], ["$uzy", "100%"],
  ] as const) {
    const caption = exampleCaption({ artist_name, track_title });
    assert.equal(checkCredits(caption, artist_name, track_title).pass, true, caption);
    assert.equal(checkAdLabel(caption).pass, true, caption);
    assert.equal(caption, caption.trim());
  }
  assert.equal(exampleCaption({ artist_name: "NOVA", track_title: "Miez de noapte" }),
    "NOVA – „Miez de noapte”. Trebuie să vezi asta! #ad");
  assert.equal(exampleCaption({ artist_name: "NOVA", track_title: null }), "NOVA. Trebuie să vezi asta! #ad");
  assert.equal(checkAdLabel(exampleCaption({ artist_name: "", track_title: null })).pass, true);
});

test("typed text is replaced only after a question", () => {
  const example = exampleCaption({ artist_name: "NOVA", track_title: null });
  assert.equal(replacesTypedText("", example), false);
  assert.equal(replacesTypedText("  \n", example), false);
  assert.equal(replacesTypedText(example + " ", example), false);
  assert.equal(replacesTypedText("clipul meu", example), true);
  assert.equal(replacesTypedText(example + " și altceva", example), true);
});
