import type { PieceDef } from '../music/score.ts'

/** Volks- und Weihnachtslieder (gemeinfrei), leichte Bearbeitungen und eigene Stücke */
export const SONGS: PieceDef[] = [
  {
    id: 'entchen', title: 'Alle meine Entchen', composer: 'Volkslied', key: 'C', time: [4, 4], tempo: 88,
    rh: 'c4/4@1 d4@2 e4@3 f4@4 | g4/2@4 g4 | a4/4@5 a4 a4 a4 | g4/1@4 | a4/4@5 a4 a4 a4 | g4/1@4 | f4/4@4 f4 f4 f4 | e4/2@3 e4 | d4/4@2 d4 d4 d4 | c4/1@1',
  },
  {
    id: 'haenschen', title: 'Hänschen klein', composer: 'Volkslied', key: 'C', time: [4, 4], tempo: 92,
    rh: 'g4/4@5 e4@3 e4/2 | f4/4@4 d4@2 d4/2 | c4/4@1 d4 e4 f4 | g4 g4 g4/2 | g4/4@5 e4 e4/2 | f4/4 d4 d4/2 | c4/4@1 e4@3 g4@5 g4 | c4/1 | d4/4@2 d4 d4 d4 | d4 e4 f4/2 | e4/4@3 e4 e4 e4 | e4 f4 g4/2 | g4/4 e4 e4/2 | f4/4 d4 d4/2 | c4/4 e4 g4 g4 | c4/1',
  },
  {
    id: 'haenschen-2', title: 'Hänschen klein – beide Hände', composer: 'Volkslied', key: 'C', time: [4, 4], tempo: 88,
    rh: 'g4/4@5 e4@3 e4/2 | f4/4@4 d4@2 d4/2 | c4/4@1 d4 e4 f4 | g4 g4 g4/2 | g4/4@5 e4 e4/2 | f4/4 d4 d4/2 | c4/4@1 e4@3 g4@5 g4 | c4/1 | d4/4@2 d4 d4 d4 | d4 e4 f4/2 | e4/4@3 e4 e4 e4 | e4 f4 g4/2 | g4/4 e4 e4/2 | f4/4 d4 d4/2 | c4/4 e4 g4 g4 | c4/1',
    lh: 'c3/1@5 | g3@1 | c3@5 | c3/2 g3 | c3/1 | g3 | c3/2 g3 | c3/1 | g3@1 | g3 | c3@5 | c3 | c3 | g3 | c3/2 g3 | c3/1',
  },
  {
    id: 'ode-rh', title: 'Ode an die Freude – Melodie', composer: 'Ludwig van Beethoven', key: 'C', time: [4, 4], tempo: 96,
    rh: 'e4/4@3 e4 f4 g4 | g4 f4 e4 d4 | c4@1 c4 d4 e4 | e4/2 d4 | e4/4@3 e4 f4 g4 | g4 f4 e4 d4 | c4 c4 d4 e4 | d4/2 c4',
  },
  {
    id: 'ode', title: 'Ode an die Freude', composer: 'Ludwig van Beethoven', key: 'C', time: [4, 4], tempo: 104,
    rh: 'e4/4@3 e4 f4 g4 | g4 f4 e4 d4 | c4@1 c4 d4 e4 | e4/4. d4/8 d4/2 | e4/4 e4 f4 g4 | g4 f4 e4 d4 | c4 c4 d4 e4 | d4/4. c4/8 c4/2 | d4/4@2 d4 e4 c4 | d4 e4/8 f4 e4/4 c4 | d4 e4/8 f4 e4/4 d4 | c4 d4 r/2 | e4/4@3 e4 f4 g4 | g4 f4 e4 d4 | c4 c4 d4 e4 | d4/4. c4/8 c4/2',
    lh: 'c3/1@5 | g3@1 | c3 | g3 | c3 | g3 | c3 | g3/2 c3 | g3/1 | g3/2 c3 | g3/1 | r/2 g3 | c3/1 | g3 | c3 | g3/2 c3',
  },
  {
    id: 'winter-ade', title: 'Winter ade', composer: 'Volkslied', key: 'C', time: [3, 4], tempo: 100,
    rh: 'e4/4@3 e4 d4 | c4/2. | e4/4 e4 d4 | c4/2. | e4/4 f4 g4 | g4 f4/8 e4 f4/4 | d4 e4 f4 | f4 e4/8 d4 e4/4 | e4 e4 f4 | g4/2. | e4/4 e4 d4 | c4/2.',
    lh: 'c3/2.@5 | c3 | c3 | c3 | c3 | g3@1 | g3 | c3@5 | c3 | c3 | g3/2.@1 | c3',
  },
  {
    id: 'bruder-jakob', title: 'Bruder Jakob', composer: 'Kanon, Volkslied', key: 'C', time: [4, 4], tempo: 96,
    rh: 'c4/4@1 d4 e4 c4 | c4 d4 e4 c4 | e4@3 f4 g4/2 | e4/4 f4 g4/2 | g4/8@4 a4@5 g4 f4 e4/4 c4 | g4/8@4 a4@5 g4 f4 e4/4 c4 | c4@2 g3@1 c4/2@2 | c4/4 g3 c4/2',
    lh: 'r/1 | r | c3/4@5 d3 e3 c3 | c3 d3 e3 c3 | e3@3 f3 g3/2 | e3/4 f3 g3/2 | c3/1 | c3',
  },
  {
    id: 'jingle', title: 'Jingle Bells – Refrain', composer: 'James Lord Pierpont', key: 'C', time: [4, 4], tempo: 116,
    rh: 'e4/4@3 e4 e4/2 | e4/4 e4 e4/2 | e4/4 g4@5 c4/4.@1 d4/8 | e4/1 | f4/4@4 f4 f4/4. f4/8 | f4/4 e4 e4 e4/8 e4 | e4/4 d4 d4 e4 | d4/2 g4@5 | e4/4@3 e4 e4/2 | e4/4 e4 e4/2 | e4/4 g4 c4/4. d4/8 | e4/1 | f4/4 f4 f4/4. f4/8 | f4/4 e4 e4 e4/8 e4 | g4/4@5 g4 f4 d4 | c4/1',
    lh: '[c3 g3]/1@5.1 | [c3 g3] | [c3 g3] | [c3 g3] | [c3 a3]@5.1 | [c3 g3] | [d3 g3]@4.1 | [b2 g3]@5.1 | [c3 g3] | [c3 g3] | [c3 g3] | [c3 g3] | [c3 a3] | [c3 g3] | [b2 g3] | [c3 g3]',
    chords: 'C | C | C | C | F | C | G | G | C | C | C | C | F | C | G | C',
  },
  {
    id: 'saints', title: 'When the Saints Go Marching In', composer: 'Spiritual', key: 'C', time: [4, 4], tempo: 132,
    rh: 'c4/4@1 e4@3 f4@4 | g4/1@5 | r/4 c4 e4 f4 | g4/1 | r/4 c4 e4 f4 | g4/2 e4 | c4 e4 | d4/1 | r/4 e4 e4 d4 | c4/2. c4/4 | e4/2 g4/4 g4 | f4/1 | r/2 e4/4 f4 | g4/2 e4 | c4 d4 | c4/1',
    lh: 'r/2. | [c3 e3 g3]/1@5.3.1 | [c3 e3 g3] | [c3 e3 g3] | [c3 e3 g3] | [c3 e3 g3] | [c3 e3 g3] | [b2 f3 g3]@5.2.1 | [b2 f3 g3] | [c3 e3 g3] | [c3 e3 bb3]@5.3.1 | [c3 f3 a3]@5.2.1 | [c3 f3 a3] | [c3 e3 g3] | [b2 f3 g3] | [c3 e3 g3]',
    chords: ' | C | C | C | C | C | C | G7 | G7 | C | C7 | F | F | C | G7 | C',
  },
  {
    id: 'gedanken', title: 'Die Gedanken sind frei', composer: 'Volkslied', key: 'C', time: [3, 4], tempo: 112,
    rh: 'g4/8@1 g4 | c5/4@3 c5 e5/8@5 c5 | g4/2@1 g4/4 | f4@4 d4@2 g4@5 | e4@3 c4@1 g4@1 | c5@3 c5 e5/8 c5 | g4/2 g4/4 | f4@4 d4 g4 | e4 c4 c5@4 | b4@3 d5/4.@5 b4/8 | c5/4 e5@5 c5@3 | b4 d5/4. b4/8 | c5/4 e5 c5@3 | a4@1 a4 c5/8@3 a4 | g4/2@1 g4/8 e5@5 | e5/4 d5/8@4 c5 b4/4@2 | c5/2@3',
    lh: 'r/4 | c3/4@5 [e3 g3]@3.1 [e3 g3] | c3 [e3 g3] [e3 g3] | b2@5 [f3 g3]@2.1 [f3 g3] | c3 [e3 g3] r | c3 [e3 g3] [e3 g3] | c3 [e3 g3] [e3 g3] | b2 [f3 g3] [f3 g3] | c3 [e3 g3] r | b2 [f3 g3] [f3 g3] | c3 [e3 g3] [e3 g3] | b2 [f3 g3] [f3 g3] | c3 [e3 g3] [e3 g3] | c3@5 [f3 a3]@2.1 [f3 a3] | c3 [e3 g3] [e3 g3] | b2 [f3 g3] [f3 g3] | [c3 e3 g3]/2',
    chords: ' | C | C | G7 | C | C | C | G7 | C | G7 | C | G7 | C | F | C | G7 | C',
  },
  {
    id: 'ah-vous', title: 'Morgen kommt der Weihnachtsmann (Mozart-Bass)', composer: 'Melodie: Frankreich; Bass nach W. A. Mozart KV 265', key: 'C', time: [4, 4], tempo: 108,
    rh: 'c5/4@1 c5 g5@4 g5 | a5@5 a5 g5/2 | f5/4@4 f5 e5@3 e5 | d5@2 d5 c5/2 | g5/4@5 g5 f5 f5 | e5 e5 d5/2 | g5/4 g5 f5 f5 | e5 e5 d5/2 | c5/4@1 c5 g5@4 g5 | a5@5 a5 g5/2 | f5/4 f5 e5 e5 | d5 d5 c5/2',
    lh: 'c3/4@5 c4@1 e4@1 c4@3 | f4@1 c4@4 e4@2 c4@4 | d4@2 b3@4 c4@2 a3@4 | f3@5 g3@4 c3/2@5 | e4/4@1 g3@5 d4@2 g3@5 | c4@3 g3@5 b3@3 g3@5 | e4 g3 d4 g3 | c4 g3 b3 g3 | c3@5 c4@1 e4@1 c4@3 | f4@1 c4 e4 c4 | d4 b3 c4 a3 | f3 g3 c3/2',
  },
  {
    id: 'mond', title: 'Der Mond ist aufgegangen', composer: 'Johann Abraham Peter Schulz', key: 'F', time: [4, 4], tempo: 84,
    rh: 'f4/4@1 | g4@2 f4@1 bb4@4 a4@3 | g4/2 f4/4 a4@2 | a4 a4 d5@5 c5@4 | bb4/2@3 a4/4@2 a4 | a4 a4 bb4 a4 | g4/2.@1 f4/4 | g4@2 f4@1 bb4 a4 | g4/2 f4/4 a4@2 | a4 a4 d5 c5 | bb4/2 a4/4 a4 | a4 a4 bb4 a4 | g4 g4 f4',
    lh: 'f3/4@2 | c3@5 f3@2 g3@1 a3@1 | c3/2@5 f3/4 f3 | f3 f3 bb2@5 a2 | c3/2 f3/4 f3@4 | f3 a3 g3 f3 | c3/2.@5 f3/4 | c3 f3 g3 a3 | c3/2 f3/4 f3 | f3 f3 bb2 a2 | c3/2 f3/4 f3 | f3 a3 g3 f3 | c3 c3 f3',
  },
  {
    id: 'tannenbaum', title: 'O Tannenbaum', composer: 'Volksweise', key: 'F', time: [3, 4], tempo: 92,
    rh: 'c4/4@1 | f4/8.@2 f4/16 f4/4 g4@3 | a4/8.@4 a4/16 a4/4. f4/8@2 | g4@3 a4@4 bb4/4@5 e4@1 | g4@3 f4@2 r/8 c5@4 | c5 a4@2 d5/4.@5 c5/8 | c5/8.@4 bb4/16@3 bb4/4. bb4/8 | bb4@4 g4@2 c5/4.@5 bb4/8 | bb4/8. a4/16@3 a4/4 c4@1 | f4/8.@2 f4/16 f4/4 g4 | a4/8. a4/16 a4/4. f4/8 | g4 a4 bb4/4 e4 | g4 f4',
    lh: 'r/4 | f3/4@5 [a3 c4]@3.1 [a3 c4] | f3 [a3 c4] [a3 c4] | c3@5 [g3 bb3]@2.1 [g3 bb3] | f3 [a3 c4] r | f3@5 [f3 bb3]/2@5.2 | c3/4 [g3 bb3] [g3 bb3] | c3 [e3 bb3] [e3 bb3] | f3 [a3 c4] r | f3 [a3 c4] [a3 c4] | f3 [a3 c4] [a3 c4] | c3 [g3 bb3] [g3 bb3] | [c3 bb3]@5.1 [f3 a3]@3.1',
    chords: ' | F | F | C7 | F | F Bb | C7 | C7 | F | F | F | C7 | C7 F',
  },
  {
    id: 'stille-nacht', title: 'Stille Nacht, heilige Nacht', composer: 'Franz Xaver Gruber', key: 'C', time: [6, 8], tempo: 40,
    rh: 'g4/8.@3 a4/16 g4/8 e4/4.@1 | g4/8.@3 a4/16 g4/8 e4/4. | d5/4@5 d5/8 b4/4.@3 | c5/4@4 c5/8 g4/4.@1 | a4/4@2 a4/8 c5/8.@4 b4/16 a4/8 | g4/8.@3 a4/16 g4/8 e4/4. | a4/4@2 a4/8 c5/8. b4/16 a4/8 | g4/8. a4/16 g4/8 e4/4. | d5/4@3 d5/8 f5/8.@5 d5/16 b4/8@1 | c5/4.@2 e5@4 | c5/8@5 g4@3 e4@1 g4/8.@5 f4/16 d4/8@2 | c4/2.@1',
    lh: 'c3/8@5 e3 g3@1 e3 g3 e3 | c3 e3 g3 e3 g3 e3 | b2@5 d3 g3@1 d3 g3 d3 | c3 e3 g3 e3 g3 e3 | c3@5 f3@2 a3@1 f3 a3 f3 | c3 e3 g3 e3 g3 e3 | c3 f3 a3 f3 a3 f3 | c3 e3 g3 e3 g3 e3 | b2 f3 g3 f3 g3 f3 | c3 e3 g3 e3 g3 e3 | c3 e3 g3 b2 f3 g3 | c3/2.',
    chords: 'C | C | G | C | F | C | F | C | G7 | C | C G7 | C',
  },
  {
    id: 'amazing-grace', title: 'Amazing Grace', composer: 'New Britain, 1829', key: 'G', time: [3, 4], tempo: 88,
    rh: 'd4/4@1 | g4/2@2 b4/8@4 g4 | b4/2 a4/4@3 | g4/2@2 e4/4@1 | d4/2@1 d4/4 | g4/2@2 b4/8 g4 | b4/2 a4/4@3 | d5/2.@5 | d5/2 b4/4@3 | d5/2@5 b4/8@4 g4@2 | b4/2 a4/4 | g4/2 e4/4@1 | d4/2 d4/4 | g4/2@2 b4/8 g4 | b4/2 a4/4 | g4/2.~ | g4/2',
    lh: 'r/4 | g2/4@5 d3@2 g3@1 | g2 d3 g3 | c3@5 e3 g3 | g2 d3 g3 | g2 d3 g3 | g2 d3 g3 | d3@5 f#3 a3 | d3 f#3 a3 | g2 d3 g3 | g2 d3 g3 | c3 e3 g3 | g2 d3 g3 | g2 d3 g3 | d3 f#3 a3 | g2 d3 g3 | [g2 d3 g3]/2',
    chords: ' | G | G | C | G | G | G | D | D | G | G | C | G | G | D | G | G',
  },
  {
    id: 'wiegenlied', title: 'Wiegenlied („Guten Abend, gut’ Nacht“)', composer: 'Johannes Brahms', key: 'C', time: [3, 4], tempo: 76,
    rh: 'e4/8@1 e4 | g4/4.@3 e4/8 e4/4 | g4/2 e4/8@1 g4@2 | c5/4@5 b4/4.@4 a4/8@3 | a4/4 g4 d4/8@1 e4@2 | f4/4@3 d4@1 d4/8 e4 | f4/4 r d4/8@1 f4@2 | b4@5 a4 g4/4@3 b4 | c5@5 r c4/8@1 c4 | c5/2@5 a4/8 f4 | g4/2@4 e4/8@2 c4@1 | f4/4@2 g4 a4 | e4/8 g4/4. c4/8@1 c4 | c5/2@5 a4/8 f4 | g4/2 e4/8 c4 | f4 g4/16 f4 e4/4 d4 | c4/2',
    lh: 'r/4 | c3/4@5 [e3 g3]@3.1 [e3 g3] | c3 [e3 g3] [e3 g3] | c3 [e3 g3] [e3 g3] | c3 [e3 g3] r | b2@5 [f3 g3]@2.1 [f3 g3] | b2 [f3 g3] [f3 g3] | b2 [f3 g3] [f3 g3] | c3 [e3 g3] [e3 g3] | c3 [f3 a3]@2.1 [f3 a3] | c3 [e3 g3] [e3 g3] | c3 [f3 a3] [f3 a3] | c3 [e3 g3] r | c3 [f3 a3] [f3 a3] | c3 [e3 g3] [e3 g3] | b2 [c3 g3] [b2 f3 g3] | [c3 e3 g3]/2',
    chords: ' | C | C | C | C | G7 | G7 | G7 | C | F | C | F | C | F | C | G7 | C',
  },
  {
    id: 'auld-lang', title: 'Auld Lang Syne (Nehmt Abschied, Brüder)', composer: 'Schottisches Volkslied', key: 'F', time: [4, 4], tempo: 92,
    rh: 'c4/4@1 | f4/4.@2 f4/8 f4/4 a4@4 | g4/4.@3 f4/8 g4/4 a4 | f4/4.@1 f4/8 a4/4@3 c5@5 | d5/2.@5 d5/4 | c5/4.@4 a4/8@2 a4/4 f4@1 | g4/4.@2 f4/8 g4/4 a4/8 g4 | f4/4.@3 d4/8@2 d4/4 c4@1 | f4/2.@3 d5/4@5 | c5/4.@4 a4/8 a4/4 f4@1 | g4/4.@2 f4/8 g4/4 d5@5 | c5/4.@4 a4/8 a4/4 c5 | d5/2. d5/4 | c5/4. a4/8 a4/4 f4 | g4/4. f4/8 g4/4 a4/8 g4 | f4/4. d4/8 d4/4 c4 | f4/2.',
    lh: 'r/4 | f3/4@5 a3 c4@1 a3 | c3@5 g3@2 bb3@1 g3 | f3 a3 c4 a3 | bb2@5 f3@2 bb3@1 f3 | f3 a3 c4 a3 | c3 g3 bb3 g3 | bb2 f3 c3@4 e3@2 | f3 a3 c4 a3 | f3 a3 c4 a3 | c3 g3 bb3 g3 | f3 a3 c4 a3 | bb2 f3 bb3 f3 | f3 a3 c4 a3 | c3 g3 bb3 g3 | bb2 f3 c3 e3 | [f3 a3]/2.',
    chords: ' | F | C7 | F | Bb | F | C7 | Bb C | F | F | C7 | F | Bb | F | C7 | Bb C | F',
  },
  {
    id: 'greensleeves', title: 'Greensleeves', composer: 'England, 16. Jahrhundert', key: 'Am', time: [3, 4], tempo: 112,
    rh: 'a4/4@1 | c5/2@3 d5/4 | e5/4.@5 f5/8 e5/4 | d5/2@4 b4/4@2 | g4/4.@1 a4/8 b4/4 | c5/2@4 a4/4@2 | a4/4. g#4/8@1 a4/4 | b4/2@3 g#4/4@2 | e4/2@1 a4/4 | c5/2@3 d5/4 | e5/4. f5/8 e5/4 | d5/2 b4/4 | g4/4. a4/8 b4/4 | c5/4.@4 b4/8 a4/4 | g#4/4.@2 f#4/8@1 g#4/4 | a4/2.@3 | a4 | g5@5 | g5/4. f5/8 e5/4 | d5/2@4 b4/4 | g4/4.@1 a4/8 b4/4 | c5/2@4 a4/4 | a4/4. g#4/8 a4/4 | b4/2 g#4/4 | e4/2. | g5@5 | g5/4. f5/8 e5/4 | d5/2 b4/4 | g4/4. a4/8 b4/4 | c5/4. b4/8 a4/4 | g#4/4. f#4/8 g#4/4 | a4/2.~ | a4/2',
    lh: 'r/4 | a2/4@5 e3@2 a3@1 | a2 e3 a3 | g2@5 d3 g3 | g2 d3 g3 | a2 e3 a3 | f2@5 c3 f3 | e2@5 b2 e3 | e2 b2 e3 | a2 e3 a3 | a2 e3 a3 | g2 d3 g3 | g2 d3 g3 | a2 e3 a3 | e2 b2 e3 | a2 e3 a3 | a2 e3 a3 | c3@5 g3@2 c4@1 | c3 g3 c4 | g2 d3 g3 | g2 d3 g3 | a2 e3 a3 | f2 c3 f3 | e2 b2 e3 | e2 b2 e3 | c3 g3 c4 | c3 g3 c4 | g2 d3 g3 | g2 d3 g3 | a2 e3 a3 | e2 b2 e3 | a2 e3 a3 | a2/2',
    chords: ' | Am | Am | G | G | Am | F | E | E | Am | Am | G | G | Am | E | Am | Am | C | C | G | G | Am | F | E | E | C | C | G | G | Am | E | Am | Am',
  },
  {
    id: 'largo', title: 'Largo aus der Sinfonie „Aus der Neuen Welt“', composer: 'Antonín Dvořák, leichte Bearbeitung', key: 'C', time: [4, 4], tempo: 60,
    rh: '!p e4/4.@2( g4/8@4 g4/2) | e4/4.@3( d4/8 c4/2) | d4/4.@2( e4/8 g4/4.@4 e4/8 | d4/1) | e4/4.@2( g4/8 g4/2) | e4/4.@3( d4/8 c4/2) | d4/4@2( e4 d4/4. c4/8 | c4/1) | !mf a4/4.@3( c5/8@5 c5/2) | b4/4.@4( g4/8@2 a4/2) | a4/4.@3( c5/8 b4/4. g4/8 | a4/1) | !p e4/4.@2( g4/8 g4/2) | e4/4.@3( d4/8 c4/2) | d4/4@2( e4 d4/4. c4/8 | c4/1)',
    lh: '[c3 g3]/1@5.1 | [a2 e3]/2@5.1 [c3 g3] | [b2 g3]/1 | [g2 d3]/2 [b2 g3] | [c3 g3]/1 | [a2 e3]/2 [c3 g3] | [g2 f3]/1@5.1 | [c3 e3] | [f3 a3]@4.2 | [g3 b3]/2 [a3 c4] | [f3 a3] [g3 b3] | [a3 c4]/1 | [c3 g3] | [a2 e3]/2 [c3 g3] | [g2 f3]/1 | [c3 e3]',
  },
  {
    id: 'canon', title: 'Kanon in C (nach Pachelbel)', composer: 'Johann Pachelbel, Bearbeitung', key: 'C', time: [4, 4], tempo: 72,
    rh: 'e5/2@3 d5 | c5 b4 | a4@3 g4 | a4 b4 | [c5 e5]@1.3 [b4 d5] | [a4 c5] [g4 b4] | [f4 a4] [e4 g4] | [f4 a4] [g4 b4] | e5/4@5 c5@3 d5@4 b4@2 | c5@4 a4@2 b4@3 g4@1 | a4@4 f4@2 g4@3 e4@1 | f4@1 a4@3 g4@2 b4@4 | c5/8@5 b4 c5 c4@1 b3@1 g4@5 d4@2 e4@3 | c4@1 c5@5 b4 a4 b4@2 e5@4 g5@5 a5 | f5@4 e5 d5 f5 e5@4 d5 c5 b4@1 | a4@4 g4 f4 e4@1 d4@2 f4@4 e4 d4 | c4/1@1',
    lh: 'c3/4@5 g3@1 g2 d3 | a2 e3 e2 b2 | f2 c3 c3 g3 | f2 c3 g2 d3 | c3 g3 g2 d3 | a2 e3 e2 b2 | f2 c3 c3 g3 | f2 c3 g2 d3 | c3 g3 g2 d3 | a2 e3 e2 b2 | f2 c3 c3 g3 | f2 c3 g2 d3 | c3 g3 g2 d3 | a2 e3 e2 b2 | f2 c3 c3 g3 | f2 c3 g2 d3 | [c3 g3]/1',
    chords: 'C G | Am Em | F C | F G | C G | Am Em | F C | F G | C G | Am Em | F C | F G | C G | Am Em | F C | F G | C',
  },
  {
    id: 'entertainer', title: 'The Entertainer – Thema', composer: 'Scott Joplin, leichte Bearbeitung', key: 'C', time: [4, 4], tempo: 144,
    rh: 'd4/8@2 d#4@3 | e4@4 c5/4@5 e4/8@1 c5/4 e4/8 c5~ | c5/2~ c5/8 c5@1 d5@2 d#5@3 | e5@4 c5@1 d5@2 e5~ e5@4 b4@1 d5/4@3 | c5/2.@2 d4/8 d#4 | e4 c5/4 e4/8 c5/4 e4/8 c5~ | c5/2. a4/8@3 g4@2 | f#4@1 a4@2 c5@3 e5~ e5@5 d5 c5 a4@1 | d5/2.@4 d4/8 d#4 | e4 c5/4 e4/8 c5/4 e4/8 c5~ | c5/2~ c5/8 c5 d5 d#5 | e5 c5 d5 e5~ e5 b4 d5/4 | c5/2. c5/8@1 d5@2 | e5@3 c5 d5 e5~ e5 c5 d5 c5 | e5 c5 d5 e5~ e5 c5 d5 c5 | e5 c5 d5 e5~ e5 b4 d5/4 | c5/2.',
    lh: 'r/4 | c3/4@5 [e3 g3 c4]@4.2.1 g2@5 [g3 bb3 c4]@3.2.1 | f2@5 [a3 c4]@2.1 e2 [g3 c4]@2.1 | g2 [e3 g3 c4] g2 [f3 g3 b3] | c3 [e3 g3 c4] [e3 g3 c4] r | c3 [e3 g3 c4] g2 [g3 bb3 c4] | f2 [a3 c4] e2 eb2 | d2@5 [f#3 a3 c4]@3.2.1 d3 [f#3 a3 c4] | [g3 b3] g2 a2 b2 | c3 [e3 g3 c4] g2 [g3 bb3 c4] | f2 [a3 c4] e2 [g3 c4] | g2 [e3 g3 c4] g2 [f3 g3 b3] | c3 [e3 g3 c4] [e3 g3 c4] r | c3 [g3 c4] bb2 [g3 c4] | a2 [a3 c4] ab2 [ab3 c4] | g2 [g3 c4] g2 [f3 g3 b3] | c3 [e3 g3 c4] [c3 e3 g3 c4]',
  },
  {
    id: 'rising-sun', title: 'House of the Rising Sun – Begleitung', composer: 'Traditional', key: 'Am', time: [6, 8], tempo: 58,
    rh: 'r/8 e4@1 a4@2 c5@5 a4 e4 | r e4 g4 c5 g4 e4 | r f#4@1 a4@2 d5@5 a4 f#4 | r f4 a4 c5 a4 f4 | r e4 a4 c5 a4 e4 | r e4 g#4@2 b4@4 g#4 e4 | r e4 a4 c5 a4 e4 | r e4 g#4 b4 g#4 e4 | [e4 a4 c5]/2.',
    lh: '[a2 a3]/2.@5.1 | [c3 c4] | [d3 d4] | [f2 f3] | [a2 a3] | [e2 e3] | [a2 a3] | [e2 e3] | [a2 a3]',
    chords: 'Am | C | D | F | Am | E | Am | E | Am',
  },
  {
    id: 'pop-regenlichter', title: 'Regenlichter', composer: 'LearnPiano – Popballade', key: 'C', time: [4, 4], tempo: 76,
    rh: '!p e4/4.@3 e4/8 g4/4@5 e4 | d4/2.@2 r/8 d4 | c4/4.@1 c4/8 e4/4@2 a4@5 | g4/4.@4 f4/8 f4/2 | e4/4.@2 e4/8 g4/4 c5@5 | b4/2@4 r/8 g4@2 a4 b4 | c5/4.@5 b4/8 a4/4 g4 | a4/2.@3 r/4 | !mf c5@3 c5/8 d5 e5/4@5 c5 | d5/4.@4 b4/8@2 g4/2@1 | c5/4@4 c5/8 b4 a4/4 c5 | a4/2@3 g4/4 f4 | c5@3 c5/8 d5 e5/4 g5@5 | d5/4.@4 b4/8 g4/4 b4 | c5/4.@4 a4/8 f4/4 g4 | c5/1^',
    lh: 'c3/8@5 g3@2 c4@1 g3 c3 g3 c4 g3 | g2@5 d3 g3 d3 g2 d3 g3 d3 | a2@5 e3 a3 e3 a2 e3 a3 e3 | f2@5 c3 f3 c3 f2 c3 f3 c3 | c3 g3 c4 g3 c3 g3 c4 g3 | g2 d3 g3 d3 g2 d3 g3 d3 | a2 e3 a3 e3 a2 e3 a3 e3 | f2 c3 f3 c3 f2 c3 f3 c3 | c3 g3 c4 g3 c3 g3 c4 g3 | g2 d3 g3 d3 g2 d3 g3 d3 | a2 e3 a3 e3 a2 e3 a3 e3 | f2 c3 f3 c3 f2 c3 f3 c3 | c3 g3 c4 g3 c3 g3 c4 g3 | g2 d3 g3 d3 g2 d3 g3 d3 | f2 c3 f3 c3 f2 c3 f3 c3 | [c3 g3 c4]/1^',
    chords: 'C | G | Am | F | C | G | Am | F | C | G | Am | F | C | G | F | C',
  },
  {
    id: 'pop-fahrtwind', title: 'Fahrtwind', composer: 'LearnPiano – Pop-Groove', key: 'G', time: [4, 4], tempo: 108,
    rh: '[g4 b4 e5]/4.@1.3.5 [g4 b4 e5]/8~ [g4 b4 e5]/4 [g4 b4 e5] | [g4 c5 e5]/4.@1.3.5 [g4 c5 e5]/8~ [g4 c5 e5]/4 [g4 c5 e5] | [g4 b4 d5]/4.@1.3.5 [g4 b4 d5]/8~ [g4 b4 d5]/4 [g4 b4 d5] | [f#4 a4 d5]/4.@1.2.5 [f#4 a4 d5]/8~ [f#4 a4 d5]/4 [f#4 a4 d5] | b4/8@2 d5@4 e5/4@5 d5/8 b4/4. | c5/8@3 d5 e5/4 g5/8@5 e5/4. | d5/8@4 b4@2 g4/4@1 b4/8 d5/4. | a4/4.@1 b4/8 a4/2 | b4/8 d5 e5/4 d5/8 b4/4. | c5/8 d5 e5/4 g5/8 e5/4. | d5/8 b4 g4/4 a4/8 b4/4. | a4/4.@3 f#4/8@1 d5/2@5 | [g4 b4 e5]/4. [g4 b4 e5]/8~ [g4 b4 e5]/2 | [g4 c5 e5]/4. [g4 c5 e5]/8~ [g4 c5 e5]/2 | [f#4 a4 d5]/4. [f#4 a4 d5]/8~ [f#4 a4 d5]/2 | [g4 b4 d5]/1',
    lh: '[e2 e3]/2@5.1 [e2 e3] | [c3 c4] [c3 c4] | [g2 g3] [g2 g3] | [d3 d4] [d3 d4] | e2/4.@5 b2/8 e3/2 | c3/4.@5 g3/8 c4/2 | g2/4.@5 d3/8 g3/2 | d3/4.@5 a3/8 d4/2 | e2/4. b2/8 e3/2 | c3/4. g3/8 c4/2 | g2/4. d3/8 g3/2 | d3/4. a3/8 d4/2 | [e2 e3]/2 [e2 e3] | [c3 c4] [c3 c4] | [d3 d4] [d3 d4] | [g2 g3]/1',
    chords: 'Em | C | G | D | Em | C | G | D | Em | C | G | D | Em | C | D | G',
  },
  {
    id: 'blues-1', title: 'Montagsblues', composer: 'LearnPiano – 12-Takt-Blues', key: 'C', time: [4, 4], tempo: 96, swing: true,
    rh: 'r/4 g4/8@1 bb4@3 c5/4@4 c5 | r g4/8 bb4 c5/4 eb5@5 | c5/2. r/4 | r/1 | r/4 g4/8 bb4 c5/4 c5 | r g4/8 bb4 c5/4 eb5 | c5/2. r/4 | r/1 | d5/4@5 d5/8 c5@4 bb4/4@3 g4@1 | c5@5 c5/8 bb4 g4/4 f4@1 | g4/8@2 bb4 c5/4~ c5/2 | c5/4 r g4/2@1',
    lh: '[c3 g3]/2@5.1 [c3 g3] | [f2 c3]@5.1 [f2 c3] | [c3 g3] [c3 g3] | [c3 g3] [c3 g3] | [f2 c3] [f2 c3] | [f2 c3] [f2 c3] | [c3 g3] [c3 g3] | [c3 g3] [c3 g3] | [g2 d3] [g2 d3] | [f2 c3] [f2 c3] | [c3 g3] [c3 g3] | [c3 g3] [g2 d3]',
    chords: 'C7 | F7 | C7 | C7 | F7 | F7 | C7 | C7 | G7 | F7 | C7 | C7 G7',
  },
  {
    id: 'boogie', title: 'Boogie im Treppenhaus', composer: 'LearnPiano – Shuffle', key: 'C', time: [4, 4], tempo: 112, swing: true,
    rh: 'e4/8@1 g4@3 a4@4 g4 c5/4@5 a4/8@4 g4 | e4 g4 a4 g4 c5/2 | eb4/8@1 e4@2 g4@4 a4@5 g4/4 e4 | c4/2.@1 r/4 | f4/8@1 a4@3 c5@5 a4 d5/4@5 c5/8@4 a4 | f4 a4 c5 a4 eb5/4@5 d5/8@4 c5 | e4@1 g4 a4 g4 c5/4 a4/8 g4 | eb4 e4 g4 e4 c4/2 | d5/8@5 b4@3 g4@1 b4 d5/4 f5@5 | c5/8@4 a4@2 f4@1 a4 c5/4 eb5@5 | c5/8@4 a4 g4 e4@1 g4/4 eb4/8@2 e4@3 | c4/1@1',
    lh: '[c3 g3]/8@5.2 [c3 g3] [c3 a3]@5.1 [c3 a3] [c3 g3] [c3 g3] [c3 a3] [c3 a3] | [c3 g3] [c3 g3] [c3 a3] [c3 a3] [c3 g3] [c3 g3] [c3 a3] [c3 a3] | [c3 g3] [c3 g3] [c3 a3] [c3 a3] [c3 g3] [c3 g3] [c3 a3] [c3 a3] | [c3 g3] [c3 g3] [c3 a3] [c3 a3] [c3 g3] [c3 g3] [c3 a3] [c3 a3] | [f2 c3] [f2 c3] [f2 d3] [f2 d3] [f2 c3] [f2 c3] [f2 d3] [f2 d3] | [f2 c3] [f2 c3] [f2 d3] [f2 d3] [f2 c3] [f2 c3] [f2 d3] [f2 d3] | [c3 g3] [c3 g3] [c3 a3] [c3 a3] [c3 g3] [c3 g3] [c3 a3] [c3 a3] | [c3 g3] [c3 g3] [c3 a3] [c3 a3] [c3 g3] [c3 g3] [c3 a3] [c3 a3] | [g2 d3] [g2 d3] [g2 e3] [g2 e3] [g2 d3] [g2 d3] [g2 e3] [g2 e3] | [f2 c3] [f2 c3] [f2 d3] [f2 d3] [f2 c3] [f2 c3] [f2 d3] [f2 d3] | [c3 g3] [c3 g3] [c3 a3] [c3 a3] [c3 g3] [c3 g3] [g2 d3] [g2 d3] | [c3 g3]/1',
    chords: 'C7 | C7 | C7 | C7 | F7 | F7 | C7 | C7 | G7 | F7 | C7 | C7',
  },
  {
    id: 'walking', title: 'Spaziergang um den Block', composer: 'LearnPiano – Walking-Bass-Blues', key: 'C', time: [4, 4], tempo: 104, swing: true,
    rh: '[e4 bb4]/4.@1.5 [e4 bb4]/8 r/2 | [eb4 a4]/4.@1.5 [eb4 a4]/8 r/2 | [e4 bb4]/4. [e4 bb4]/8 r/2 | [e4 bb4]/4. [e4 bb4]/8 r/2 | [eb4 a4]/4. [eb4 a4]/8 r/2 | [eb4 a4]/4. [eb4 a4]/8 r/2 | [e4 bb4]/4. [e4 bb4]/8 r/2 | [e4 bb4]/4. [e4 bb4]/8 r/2 | [f4 b4]/4.@1.5 [f4 b4]/8 r/2 | [eb4 a4]/4. [eb4 a4]/8 r/2 | [e4 bb4]/4 r [f4 b4] r | [e4 bb4]/1',
    lh: 'c3/4@5 e3@3 g3@2 a3@1 | f2@5 a2@4 c3@2 d3@1 | c3@5 e3 g3 a3 | bb3@1 a3@2 g3@3 e3@5 | f2@5 a2 c3 d3 | eb3@1 d3@2 c3@3 a2@5 | c3 e3 g3 a3 | g3@1 e3@2 d3@3 c3@4 | g2@5 b2@4 d3@2 e3@1 | f3@1 eb3@2 c3@3 a2@5 | c3 e3 g2 b2 | c3/1',
    chords: 'C7 | F7 | C7 | C7 | F7 | F7 | C7 | C7 | G7 | F7 | C7 G7 | C7',
  },
  {
    id: 'nachtlicht', title: 'Nachtlicht', composer: 'LearnPiano – Jazzballade', key: 'C', time: [4, 4], tempo: 72, swing: true,
    rh: '!p f4/4@1 a4@3 c5/4.@5 a4/8 | b4/2.@4 g4/4@2 | e4@1 g4@2 b4/4.@4 g4/8 | a4/1@3 | f4/4@1 a4 c5/4. d5/8 | b4/4@4 a4 g4/4. f4/8 | e4/1@2 | r/1 | !mf a4/4.@1 c5/8@3 e5/2@5 | d5/4.@4 b4/8@2 g4/2@1 | f4/4@1 g4 a4 c5@5 | b4/1@4 | !p f4/4 a4 c5/4. a4/8 | b4/2 g4/4 f4 | e4/1~ | [e4 g4 b4 d5]@1.2.4.5^',
    lh: '[d3 c4]/1@5.1 | [g2 f3]@5.1 | [c3 b3]@5.1 | [a2 g3]@5.1 | [d3 c4] | [g2 f3] | [c3 b3] | [c3 a3]/2 [c3 g3] | [f2 e3]/1@5.1 | [e2 d3] | [d3 c4] | [g2 f3] | [d3 c4] | [g2 f3] | [c3 b3] | [c3 g3]^',
    chords: 'Dm7 | G7 | Cmaj7 | Am7 | Dm7 | G7 | Cmaj7 | C6 | Fmaj7 | Em7 | Dm7 | G7 | Dm7 | G7 | Cmaj7 | Cmaj7',
  },
]
