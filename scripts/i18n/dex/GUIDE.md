# Translation guide: per-game Pokédex texts and ability descriptions (EN → PT-BR)

These translations fill a gap: no main-series game has Brazilian Portuguese text yet.
They are shown in the app as "tradução PokéDaily", so they must read like the official
Brazilian localisation (Pokémon GO, anime, TCG) and stay faithful to the English.

## Voice

- Natural Brazilian Portuguese, the way Pokémon GO's Pokédex sounds: clear, short and a little
  playful. Avoid European Portuguese ("comboio", "ecrã", "rapariga") and stiff literal phrasing.
- Present tense, third person, like an encyclopaedia entry. Keep the meaning and every fact;
  do not add, drop or "improve" information.
- Keep sentence count close to the original. Don't merge entries or add commentary.
- Typography: Brazilian quotation marks are fine as "…"; use the ellipsis character only when
  the source has one.

## Terms

- Pokémon names stay as they are (Pikachu, Mr. Mime, Farfetch'd). "Pokémon" never takes a
  plural -s.
- Use the glossary (official names) for moves, items, types and game terms. Moves without an
  official name: translate the move's MEANING in the sentence naturally; don't invent a
  capitalised name.
- Types: lower-case when used as adjectives ("um Pokémon do tipo Fogo" keeps the type
  capitalised as in the games; "ataques elétricos" as a plain adjective is fine).
- Berry → Fruta/Frutas. Poké Ball → Poké Bola. Trainer → Treinador / Treinadora (or neutral
  "pessoas que treinam" only when the gender matters).
- Place names and characters (Kanto, Galar, Paldea, Professor Oak) stay as in the original.

## Units

Convert imperial units to metric and round naturally, as Brazilian localisations do:
feet → metros, inches → centímetros, miles → quilômetros, pounds → quilos,
°F → °C, mph → km/h. Example: "over 3 feet" → "mais de 1 metro"; "about 220 pounds" →
"cerca de 100 kg"; "2,000 °F" → "1.100 °C". Use Brazilian number format (1.100; 1,5).

## Format

- Input: JSON object `{ "key": "English text" }`. Output: the SAME keys, same order, each
  value the PT-BR text. No other keys, no empty values, no line breaks inside values.
- Valid JSON (escape double quotes inside text as \").
