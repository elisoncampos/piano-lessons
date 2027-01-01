/** English (EN-US) overlays for lessons, foundations, parts, and pieces. */
import type { PartId } from "../lessons"

export const PARTS_EN: Record<PartId, { title: string; goal?: string }> = {
  "first-steps": {
    "title": "First steps",
    "goal": "Ode to Joy"
  },
  "rhythm-melodies": {
    "title": "Rhythm and melodies",
    "goal": "Lullaby and Twinkle, Twinkle, Little Star"
  },
  "left-hand": {
    "title": "The left hand",
    "goal": "the Lullaby with both hands"
  },
  "chords": {
    "title": "Chords",
    "goal": "Village Theme"
  },
  "game-sounds": {
    "title": "Game music sounds",
    "goal": "Hero Fanfare and Korobeiniki, the Tetris theme"
  },
  "your-repertoire": {
    "title": "Your repertoire",
    "goal": "Clearing and a song of your choice"
  },
  "beyond-basics": {
    "title": "Beyond the basics"
  },
  "sight-reading": {
    "title": "Reading sheet music"
  }
} as const

export const PIECES_EN: Record<string, { title: string; credit?: string; about?: string }> = {
  "ritmo": {
    "title": "Long and short notes"
  },
  "baixo": {
    "title": "Bass notes"
  },
  "acordes-esquerda": {
    "title": "C, F, and G in the left hand"
  },
  "ode": {
    "title": "Ode to Joy",
    "credit": "Beethoven · public domain",
    "about": "Almost every pianist’s first song. Just five notes, one for each finger."
  },
  "ode-inicio": {
    "title": "Ode to Joy (opening)"
  },
  "ninar": {
    "title": "Lullaby",
    "credit": "Original composition for this app",
    "about": "Slow and counted in 3, like lullabies from adventure games."
  },
  "estrelinha": {
    "title": "Twinkle, Twinkle, Little Star",
    "credit": "Folk song · public domain",
    "about": "You already know it. Here the hand opens to reach one extra note."
  },
  "estrelinha-inicio": {
    "title": "Twinkle, Twinkle, Little Star (opening)"
  },
  "vila": {
    "title": "Village Theme",
    "credit": "Original composition for this app",
    "about": "A quiet RPG-town mood, with chords in the left hand."
  },
  "preludio": {
    "title": "Arpeggio Prelude",
    "credit": "Original composition for this app",
    "about": "Chords played one note at a time, rising and falling like a harp."
  },
  "preludio-inicio": {
    "title": "Arpeggio Prelude (opening)"
  },
  "fanfarra": {
    "title": "Hero Fanfare",
    "credit": "Original composition for this app",
    "about": "An adventure opening: firm notes, leaps, and a marching rhythm."
  },
  "korobeiniki": {
    "title": "Korobeiniki",
    "credit": "Russian folk song · public domain",
    "about": "A minor key and a lively rhythm. It’s the melody that became famous in Tetris."
  },
  "korobeiniki-inicio": {
    "title": "Korobeiniki (opening)"
  },
  "floresta-compara": {
    "title": "B-flat and B"
  },
  "floresta-tres": {
    "title": "F, A, B"
  },
  "floresta-passos": {
    "title": "Five forest notes"
  },
  "vaivem": {
    "title": "F and G in the left hand"
  },
  "clareira": {
    "title": "Clearing",
    "credit": "Original composition for this app",
    "about": "Explore the Lydian mode with a natural B and the back-and-forth between F and G chords."
  }
}

export type StepCopy = { title: string; text?: string; linkLabel?: string }
export type LessonCopy = { title: string; steps: StepCopy[] }
export const LESSONS_EN: Record<string, LessonCopy> = {
  "postura": {
    "title": "Posture and fingers",
    "steps": [
      {
        "title": "Three fingers, three keys",
        "text": "Sit facing the middle of the piano with your feet supported. Round the hand without squeezing. Play C, D, and E with fingers 1, 2, and 3."
      },
      {
        "title": "Now walk back",
        "text": "Return along the same keys, starting with finger 3. Release one key as you play the next."
      }
    ]
  },
  "teclado": {
    "title": "Finding C",
    "steps": [
      {
        "title": "Find Middle C",
        "text": "Middle C appears as C4. Play C, move to the white key between the two black keys, and return to C."
      },
      {
        "title": "Play a C",
        "text": "Pick any octave. Try to find a C from the pattern of the keys alone."
      }
    ]
  },
  "notas-brancas": {
    "title": "The seven notes",
    "steps": [
      {
        "title": "The group of two black keys",
        "text": "Play C, D, and E. D sits between the two black keys, and E is right after them."
      },
      {
        "title": "The group of three black keys",
        "text": "Move your hand. Start with the thumb on F and play F, G, A, and B."
      },
      {
        "title": "Find G, E, and F",
        "text": "Play those three notes in the order asked, in the same octave."
      }
    ]
  },
  "posicao-do": {
    "title": "C position",
    "steps": [
      {
        "title": "One key per finger",
        "text": "Play from C up to G with the right hand. Keep the wrist loose and the fingers close to the keys."
      },
      {
        "title": "Up and down without stopping",
        "text": "Play from C to G and back to C. Play G only once. Try to keep a steady pulse."
      }
    ]
  },
  "primeira-melodia": {
    "title": "Your first song",
    "steps": [
      {
        "title": "The first four notes",
        "text": "Listen to the Ode to Joy demo. Then play E, E, F, and G. Release the E before repeating it."
      },
      {
        "title": "Finish the first phrase",
        "text": "Go back to the start and continue to the long D. Listen to how long each note lasts."
      },
      {
        "title": "How does the song begin?",
        "text": "Play the first four notes of Ode to Joy from memory."
      },
      {
        "title": "All of Ode to Joy",
        "text": "Play the melody with the right hand. The second phrase is like the first, but it ends on C."
      }
    ]
  },
  "ritmo": {
    "title": "Long and short notes",
    "steps": [
      {
        "title": "Music has a pulse, like a clock.",
        "text": "Tap your foot slowly: 1, 2, 3, 4. Each tap is a beat."
      },
      {
        "title": "Listen to notes that last different lengths.",
        "text": "The bar length shows how long to hold the key."
      },
      {
        "title": "Short note: 1 beat. Long note: 2 or 4 beats.",
        "text": "Count out loud while you hold."
      },
      {
        "title": "Play while counting, and hold the long notes.",
        "text": "The app waits for you, but try to follow the pulse."
      },
      {
        "title": "Return to Ode to Joy while counting the beats.",
        "text": "First press Listen and count along."
      }
    ]
  },
  "compasso-3": {
    "title": "Counting to 3",
    "steps": [
      {
        "title": "Not every piece counts to 4.",
        "text": "Waltzes and lullabies count 1, 2, 3. 1, 2, 3."
      },
      {
        "title": "Mark beat one a little stronger.",
        "text": "Keep the other two lighter and feel the sway."
      },
      {
        "title": "Listen to this lullaby while counting 1, 2, 3.",
        "text": "The first note of each group is long: it lasts 2 beats."
      },
      {
        "title": "Play with the right hand."
      },
      {
        "title": "Nice! You just played in 3.",
        "text": "And your hand never left C position."
      }
    ]
  },
  "mudar-posicao": {
    "title": "Opening the hand",
    "steps": [
      {
        "title": "Sometimes the melody goes past G.",
        "text": "Then the hand needs to open a little."
      },
      {
        "title": "In Twinkle, Twinkle, Little Star, the pinky reaches A.",
        "text": "Finger 4 stays on G and finger 5 reaches A, one key higher."
      },
      {
        "title": "Listen to the opening."
      },
      {
        "title": "Play the opening.",
        "text": "After A, the hand returns to C position."
      },
      {
        "title": "Now the whole song."
      }
    ]
  },
  "escala-maior": {
    "title": "The scale and the thumb",
    "steps": [
      {
        "title": "A scale is a ladder of notes.",
        "text": "You climb one key at a time from C up to the next C."
      },
      {
        "title": "The C major scale uses only white keys.",
        "text": "C, D, E, F, G, A, B, and C."
      },
      {
        "title": "That’s 8 notes and you have 5 fingers.",
        "text": "The trick is tucking the thumb under the hand."
      },
      {
        "title": "Play C, D, and E with fingers 1, 2, and 3."
      },
      {
        "title": "With 3 on E, tuck the thumb under to F.",
        "text": "Don’t lift the wrist. The thumb does the walking."
      },
      {
        "title": "Then continue with 1, 2, 3, 4, and 5.",
        "text": "F, G, A, B, and C."
      },
      {
        "title": "Play the C major scale ascending.",
        "text": "Go slowly. The next key and finger appear on the keyboard."
      },
      {
        "title": "Now ascending and descending.",
        "text": "On the way down, finger 3 crosses over the thumb."
      },
      {
        "title": "With that, the hand can travel the whole keyboard.",
        "text": "Game melodies do this all the time."
      }
    ]
  },
  "mao-esquerda": {
    "title": "The left hand",
    "steps": [
      {
        "title": "Now it’s the left hand’s turn.",
        "text": "It usually plays the lower notes that support the music."
      },
      {
        "title": "Place the left pinky on the C below Middle C.",
        "text": "The other fingers sit on D, E, F, and G. The thumb sits on G."
      },
      {
        "title": "Go up and down with the left hand."
      },
      {
        "title": "In the left hand, ascending starts with the pinky.",
        "text": "It’s the mirror of the right hand."
      },
      {
        "title": "Again, slowly."
      }
    ]
  },
  "baixo": {
    "title": "Bass notes",
    "steps": [
      {
        "title": "One low, long note already makes a foundation.",
        "text": "That’s what the bass does in a band."
      },
      {
        "title": "Listen: C, F, G, and C, each lasting 4 beats."
      },
      {
        "title": "Play with the left hand, holding each note."
      },
      {
        "title": "C, F, and G underpin a lot of music.",
        "text": "You’ll meet this trio again in chords."
      }
    ]
  },
  "maos-juntas": {
    "title": "Both hands together",
    "steps": [
      {
        "title": "Playing with both hands is the biggest early challenge.",
        "text": "The secret: each hand alone first, then together, slowly."
      },
      {
        "title": "First, the right hand."
      },
      {
        "title": "Now only the left.",
        "text": "Meanwhile the app plays the right hand for you."
      },
      {
        "title": "Now together.",
        "text": "When two keys light up at once, press both at the same time."
      },
      {
        "title": "Both hands."
      },
      {
        "title": "That was hard — and you did it!",
        "text": "If you get stuck, go back to one hand. Every pianist practices that way."
      }
    ]
  },
  "triades-maiores": {
    "title": "Major chords",
    "steps": [
      {
        "title": "A chord is three notes played together.",
        "text": "It sets the mood behind the melody."
      },
      {
        "title": "C major has C, E, and G.",
        "text": "In chord symbols, just the letter: C."
      },
      {
        "title": "Use fingers 1, 3, and 5 of the right hand.",
        "text": "Fingers 2 and 4 float above the skipped keys."
      },
      {
        "title": "Play C major (C)."
      },
      {
        "title": "The recipe: take a white key, skip one, take, skip, take.",
        "text": "It also works starting on other notes."
      },
      {
        "title": "Play F major (F)."
      },
      {
        "title": "Play G major (G)."
      },
      {
        "title": "Now without help: C major (C)."
      }
    ]
  },
  "triades-menores": {
    "title": "Minor chords",
    "steps": [
      {
        "title": "Minor chords sound sad or mysterious.",
        "text": "Many forest, cave, and farewell themes use them."
      },
      {
        "title": "A minor has A, C, and E.",
        "text": "In chord symbols, an m after the letter: Am."
      },
      {
        "title": "Play A minor (Am).",
        "text": "Only white keys, fingers 1, 3, and 5."
      },
      {
        "title": "Play D minor (Dm)."
      },
      {
        "title": "Play E minor (Em)."
      },
      {
        "title": "From major to minor, only the middle note drops.",
        "text": "C major has E. C minor has E-flat, the black key beside it."
      },
      {
        "title": "Play C major (C)."
      },
      {
        "title": "Now C minor (Cm).",
        "text": "Only the middle finger drops one key."
      }
    ]
  },
  "acompanhar": {
    "title": "Accompanying with the left hand",
    "steps": [
      {
        "title": "In most songs, the left hand plays chords and the right plays the melody.",
        "text": "Let’s build three chords that barely move the hand."
      },
      {
        "title": "C major, with the pinky on C.",
        "text": "Fingers 5, 3, and 1: C, E, and G."
      },
      {
        "title": "F major, with the pinky still on C.",
        "text": "Fingers 5, 2, and 1: C, F, and A. Those are the notes of F, in another order."
      },
      {
        "title": "G7: the pinky drops to B.",
        "text": "Fingers 5, 2, and 1: B, F, and G. This chord wants to return to C."
      },
      {
        "title": "Play all three, holding each one."
      },
      {
        "title": "Listen to Village Theme.",
        "text": "The right hand plays the melody. The left holds these chords."
      },
      {
        "title": "Play the melody with the right hand."
      },
      {
        "title": "Now the chords with the left hand.",
        "text": "The app plays the melody along with you."
      },
      {
        "title": "Both hands together."
      }
    ]
  },
  "arpejos": {
    "title": "Arpeggios",
    "steps": [
      {
        "title": "An arpeggio is a chord played one note at a time.",
        "text": "Instead of pressing everything together, you rise and fall through it."
      },
      {
        "title": "The Final Fantasy Prelude is almost all arpeggios.",
        "text": "It’s that harp-like sound that climbs and falls."
      },
      {
        "title": "C arpeggio: C, E, G, and the C above.",
        "text": "Fingers 1, 2, 3, and 5. Open the hand wide."
      },
      {
        "title": "Listen to four chords as arpeggios.",
        "text": "C, A minor, F, and G."
      },
      {
        "title": "Play them, one chord at a time.",
        "text": "The hand jumps to the next chord and keeps its shape."
      },
      {
        "title": "If you have a pedal, press and hold it.",
        "text": "The notes keep ringing together, and the arpeggio becomes a cascade."
      },
      {
        "title": "The whole prelude, with the left hand on the bass."
      }
    ]
  },
  "fanfarra": {
    "title": "Hero fanfare",
    "steps": [
      {
        "title": "Every adventure starts with a fanfare.",
        "text": "Think of a Dragon Quest opening: firm, like a parade."
      },
      {
        "title": "The secret is the rhythm: long, short, long.",
        "text": "The short note pushes into the next one."
      },
      {
        "title": "Listen to Hero Fanfare."
      },
      {
        "title": "Play the melody.",
        "text": "Play firmly, with the fingertip."
      },
      {
        "title": "Now with chords in the left hand.",
        "text": "They’re the same three chords from Village Theme."
      }
    ]
  },
  "tom-menor": {
    "title": "Melodies in a minor key",
    "steps": [
      {
        "title": "Battles and darker themes often use a minor key.",
        "text": "Ys, Chrono Trigger, and Final Fantasy are full of them."
      },
      {
        "title": "A-minor position starts with the thumb on A.",
        "text": "A, B, C, D, and E. Only white keys, but home is now A."
      },
      {
        "title": "Go up and down in A-minor position."
      },
      {
        "title": "Listen to Korobeiniki, an old Russian song.",
        "text": "You know it: it’s the Tetris theme."
      },
      {
        "title": "Play the opening. It fits entirely in this position."
      },
      {
        "title": "Now the whole piece.",
        "text": "In the second part the hand shifts. Follow the finger numbers."
      }
    ]
  },
  "floresta": {
    "title": "The sound of the forest",
    "steps": [
      {
        "title": "Let’s explore the Lydian mode.",
        "text": "By the end of the lesson you’ll play Clearing with both hands."
      },
      {
        "title": "Everything revolves around F.",
        "text": "F is home: the music leaves it and returns to it."
      },
      {
        "title": "Hear the difference: first with B-flat, then with B.",
        "text": "The first sounds ordinary. The second sounds magical, a little mischievous."
      },
      {
        "title": "The secret is the white B above F.",
        "text": "That sound is called the Lydian mode. Just remember F with B."
      },
      {
        "title": "Thumb on F, just above Middle C.",
        "text": "Index on A and middle on B. G stays free under the hand."
      },
      {
        "title": "F, A, B. Up and down.",
        "text": "The hand stays still. Only the fingers move."
      },
      {
        "title": "Listen to the back-and-forth motion.",
        "text": "Notice which note turns the melody around."
      },
      {
        "title": "Repeat the exercise with a relaxed hand."
      },
      {
        "title": "For the full piece, open the hand a little more.",
        "text": "Ring on C and pinky on D. Five fingers: F, A, B, C, and D."
      },
      {
        "title": "Wander through the five notes.",
        "text": "The short bars are quick notes. Start slowly."
      },
      {
        "title": "Now the left hand: the forest sway.",
        "text": "F chord, G chord, and back. That rock keeps the music floating."
      },
      {
        "title": "The F chord in the left hand.",
        "text": "Pinky on F, middle on A, thumb on C."
      },
      {
        "title": "For G, the whole hand shifts one key to the right.",
        "text": "The shape stays the same: G, B, and D."
      },
      {
        "title": "Go back and forth between the two.",
        "text": "Lift the whole hand and land one key over."
      },
      {
        "title": "Putting it together: Clearing.",
        "text": "A piece written for the app, with the same notes and the same sway."
      },
      {
        "title": "Play the melody.",
        "text": "The app plays the chords with you."
      },
      {
        "title": "Now both hands.",
        "text": "The chords change at the start of each measure."
      }
    ]
  },
  "sua-musica": {
    "title": "Any song you want",
    "steps": [
      {
        "title": "Pick a song to study in short chunks.",
        "text": "Start with a phrase you can already sing from memory."
      },
      {
        "title": "Find a MIDI file of the song.",
        "text": "Search the song name plus piano MIDI. Solo piano versions work best."
      },
      {
        "title": "In the Songs tab, import the file.",
        "text": "The app splits the hands and turns it into a note-by-note lesson, like the ones here.",
        "linkLabel": "Open Songs"
      },
      {
        "title": "Learn in pieces.",
        "text": "Listen, play the right hand alone, then the left, then together. One passage at a time."
      },
      {
        "title": "And slowly. Always slowly.",
        "text": "Speed comes on its own with repetition."
      }
    ]
  },
  "inversoes": {
    "title": "Inversions",
    "steps": [
      {
        "title": "You can play a chord’s notes in another order.",
        "text": "It’s still the same chord. Only the bottom note changes."
      },
      {
        "title": "The usual shape: C on the bottom.",
        "text": "Fingers 1, 3, and 5."
      },
      {
        "title": "Move C up top: E, G, C.",
        "text": "That’s first inversion, written C/E. Fingers 1, 2, and 5."
      },
      {
        "title": "Play C with E on the bottom (C/E)."
      },
      {
        "title": "Move E up as well: G, C, E.",
        "text": "That’s second inversion, written C/G. Fingers 1, 3, and 5."
      },
      {
        "title": "Play C with G on the bottom (C/G)."
      },
      {
        "title": "Inversions let you change chords with little hand movement.",
        "text": "That’s what you did in the left hand: F with C on the bottom (F/C)."
      },
      {
        "title": "Play C."
      },
      {
        "title": "Now F with C on the bottom (F/C)."
      },
      {
        "title": "And return to C."
      }
    ]
  },
  "tetrades": {
    "title": "Seventh chords",
    "steps": [
      {
        "title": "Stack one more note and the chord gets richer.",
        "text": "That fourth note is called the seventh. Chrono Trigger uses this sound a lot."
      },
      {
        "title": "Cmaj7: C major plus B.",
        "text": "A soft, dreamy sound."
      },
      {
        "title": "Play Cmaj7."
      },
      {
        "title": "G7: G major plus F.",
        "text": "A tense sound that wants to return to C."
      },
      {
        "title": "Play G7."
      },
      {
        "title": "Dm7: D minor plus C.",
        "text": "A relaxed sound."
      },
      {
        "title": "Play Dm7."
      },
      {
        "title": "Now without help: Am7."
      }
    ]
  },
  "menor-harmonica": {
    "title": "The epic minor sound",
    "steps": [
      {
        "title": "In A minor, replace G with G-sharp.",
        "text": "This scale is called harmonic minor. It sounds epic, almost Middle Eastern."
      },
      {
        "title": "Play the A harmonic minor scale."
      },
      {
        "title": "With G-sharp, E7 appears.",
        "text": "E, G-sharp, B, and D. It’s the suspense chord of battles."
      },
      {
        "title": "Play E7."
      },
      {
        "title": "Now resolve to Am.",
        "text": "Hear how it comes home?"
      }
    ]
  },
  "ler-sol": {
    "title": "Treble clef",
    "steps": [
      {
        "title": "From the ledger line to E",
        "text": "Play C, D, E, and D. The gold line marks the current note. Watch each notehead’s height and the matching key."
      },
      {
        "title": "Read four notes",
        "text": "Now with the staff alone. Play each note as it reaches the gold line."
      }
    ]
  },
  "ler-ritmo": {
    "title": "Duration and rests",
    "steps": [
      {
        "title": "See how long to hold",
        "text": "Count to four in each measure. Play C for two beats, D and E for one each, and G for four. Listen to the demo."
      },
      {
        "title": "Let the rest breathe",
        "text": "Wait one beat on the rest after the first note. I’ll watch the gaps between attacks."
      }
    ]
  },
  "ler-fa": {
    "title": "Bass clef",
    "steps": [
      {
        "title": "Find F",
        "text": "Start with the left index on the F below Middle C and walk down the white keys to C. On the computer, use Z to drop an octave and X to return."
      },
      {
        "title": "Read in bass clef",
        "text": "Play the new shape with the left hand. Use the two dots to orient yourself."
      }
    ]
  },
  "ler-juntas": {
    "title": "Two staves, two hands",
    "steps": [
      {
        "title": "Line up the hands",
        "text": "Play two Cs and hold the lower one while the right hand moves on. On the computer, adjust the octave with Z or X until A plays C3 and K plays C4."
      },
      {
        "title": "Read both staves",
        "text": "Play together the notes that cross the gold line at the same time."
      }
    ]
  }
}

export type FoundationCopy = {
  title: string
  aim: string
  question: string
  answers: string[]
  explanation: string
  steps: { title: string; text: string; hint: string }[]
}
export const FOUNDATIONS_EN: Record<string, FoundationCopy> = {
  "postura": {
    "title": "Posture and fingers",
    "aim": "Prepare the right hand and play your first three notes.",
    "question": "Which finger is 1 in the right hand?",
    "answers": [
      "Index",
      "Thumb",
      "Pinky"
    ],
    "explanation": "In both hands, the thumb is 1. Then come index (2), middle (3), ring (4), and pinky (5).",
    "steps": [
      {
        "title": "Three fingers, three keys",
        "text": "Sit facing the middle of the piano with your feet supported. Round the hand without squeezing. Play C, D, and E with fingers 1, 2, and 3.",
        "hint": "Start with the thumb on the white key just before two black keys."
      },
      {
        "title": "Now walk back",
        "text": "Return along the same keys, starting with finger 3. Release one key as you play the next.",
        "hint": "Start on E. Move one white key at a time back to the thumb."
      }
    ]
  },
  "teclado": {
    "title": "Finding C",
    "aim": "Use the black keys to find C in any octave.",
    "question": "Where is C?",
    "answers": [
      "Between two black keys",
      "Before three black keys",
      "Before two black keys"
    ],
    "explanation": "Black keys form groups of two and three. The white key just left of a group of two is C. The letter C names that note.",
    "steps": [
      {
        "title": "Find Middle C",
        "text": "Middle C appears as C4. Play C, move to the white key between the two black keys, and return to C.",
        "hint": "The white key between the two black keys is D."
      },
      {
        "title": "Play a C",
        "text": "Pick any octave. Try to find a C from the pattern of the keys alone.",
        "hint": "Look for two black keys together. Check the white key just to their left."
      }
    ]
  },
  "notas-brancas": {
    "title": "The seven notes",
    "aim": "Recognize the seven notes by letter and by black-key groups.",
    "question": "Which note comes right after E on the white keys?",
    "answers": [
      "F",
      "G",
      "D"
    ],
    "explanation": "C, D, E, F, G, A, and B are the seven note names. After B, the pattern starts again at C.",
    "steps": [
      {
        "title": "The group of two black keys",
        "text": "Play C, D, and E. D sits between the two black keys, and E is right after them.",
        "hint": "Use the index finger on D, between thumb and middle."
      },
      {
        "title": "The group of three black keys",
        "text": "Move your hand. Start with the thumb on F and play F, G, A, and B.",
        "hint": "F is the white key just before three black keys. B sits after the last one."
      },
      {
        "title": "Find G, E, and F",
        "text": "Play those three notes in the order asked, in the same octave.",
        "hint": "G sits between the first two black keys of the group of three. E and F are neighbors."
      }
    ]
  },
  "posicao-do": {
    "title": "C position",
    "aim": "Go up and down the five keys you’ll use in the melody.",
    "question": "With the right thumb on C and one finger per white key, who plays G?",
    "answers": [
      "The middle finger",
      "The ring finger",
      "The pinky"
    ],
    "explanation": "In C position, each right-hand finger covers one key. The thumb plays C, index D, middle E, ring F, and pinky G.",
    "steps": [
      {
        "title": "One key per finger",
        "text": "Play from C up to G with the right hand. Keep the wrist loose and the fingers close to the keys.",
        "hint": "Use all five fingers in order, thumb to pinky."
      },
      {
        "title": "Up and down without stopping",
        "text": "Play from C to G and back to C. Play G only once. Try to keep a steady pulse.",
        "hint": "On the way down, use fingers 4, 3, 2, and 1. Return through F."
      }
    ]
  },
  "primeira-melodia": {
    "title": "Your first song",
    "aim": "Combine the right hand’s five notes to play Beethoven’s Ode to Joy.",
    "question": "The melody starts on E. In C position, which finger do you start with?",
    "answers": [
      "1 · Thumb",
      "3 · Middle",
      "5 · Pinky"
    ],
    "explanation": "E sits in the middle of C position. Start with finger 3 and keep the ring and pinky ready for F and G.",
    "steps": [
      {
        "title": "The first four notes",
        "text": "Listen to the Ode to Joy demo. Then play E, E, F, and G. Release the E before repeating it.",
        "hint": "Fingers 3, 3, 4, and 5."
      },
      {
        "title": "Finish the first phrase",
        "text": "Go back to the start and continue to the long D. Listen to how long each note lasts.",
        "hint": "After the first four notes, repeat G and walk down to D."
      },
      {
        "title": "How does the song begin?",
        "text": "Play the first four notes of Ode to Joy from memory.",
        "hint": "Start with finger 3 twice. Then move two white keys higher."
      },
      {
        "title": "All of Ode to Joy",
        "text": "Play the melody with the right hand. The second phrase is like the first, but it ends on C.",
        "hint": "In the last part, play D, C, and repeat C."
      }
    ]
  },
  "ler-sol": {
    "title": "Treble clef",
    "aim": "Read C, D, and E on the right-hand staff.",
    "question": "When notes rise on the staff, which way do you play?",
    "answers": [
      "To the left",
      "To the right",
      "On the same key"
    ],
    "explanation": "Read left to right. In treble clef, Middle C has a short ledger line below the five lines. D sits just above it, and E is on the first line from the bottom.",
    "steps": [
      {
        "title": "From the ledger line to E",
        "text": "Play C, D, E, and D. The gold line marks the current note. Watch each notehead’s height and the matching key.",
        "hint": "Find C by the little line that crosses the note."
      },
      {
        "title": "Read four notes",
        "text": "Now with the staff alone. Play each note as it reaches the gold line.",
        "hint": "The first note sits on the bottom line of the staff. That line is E."
      }
    ]
  },
  "ler-ritmo": {
    "title": "Duration and rests",
    "aim": "Connect note shapes with the length of the bars.",
    "question": "In 4/4, how many beats is an open notehead with a stem?",
    "answers": [
      "One beat",
      "Two beats",
      "Four beats"
    ],
    "explanation": "A quarter note has a filled head and lasts one beat. A half note is open with a stem and lasts two. A whole note is open with no stem and lasts four. The mark between notes means silence.",
    "steps": [
      {
        "title": "See how long to hold",
        "text": "Count to four in each measure. Play C for two beats, D and E for one each, and G for four. Listen to the demo.",
        "hint": "The bar length matches the written duration."
      },
      {
        "title": "Let the rest breathe",
        "text": "Wait one beat on the rest after the first note. I’ll watch the gaps between attacks.",
        "hint": "Count one on C, two in silence, three and four on D."
      }
    ]
  },
  "ler-fa": {
    "title": "Bass clef",
    "aim": "Find the low notes with the left hand.",
    "question": "Which line do the two bass-clef dots surround?",
    "answers": [
      "The bottom line",
      "The fourth line from the bottom",
      "The third line from the bottom"
    ],
    "explanation": "The two dots mark the F line. Moving down the staff: E in the space below, D on the middle line, and C in the space just below D.",
    "steps": [
      {
        "title": "Find F",
        "text": "Start with the left index on the F below Middle C and walk down the white keys to C. On the computer, use Z to drop an octave and X to return.",
        "hint": "The left pinky plays the low C."
      },
      {
        "title": "Read in bass clef",
        "text": "Play the new shape with the left hand. Use the two dots to orient yourself.",
        "hint": "The first space below the middle line is C."
      }
    ]
  },
  "ler-juntas": {
    "title": "Two staves, two hands",
    "aim": "Read simultaneous notes in treble and bass clef.",
    "question": "What should you do when one note sits exactly above another?",
    "answers": [
      "Play them together",
      "Play the lower one first",
      "Alternate hands"
    ],
    "explanation": "Notes stacked vertically start together. Here the right hand reads the upper staff in blue and the left reads the lower staff in orange.",
    "steps": [
      {
        "title": "Line up the hands",
        "text": "Play two Cs and hold the lower one while the right hand moves on. On the computer, adjust the octave with Z or X until A plays C3 and K plays C4.",
        "hint": "Thumbs point toward the center of the keyboard."
      },
      {
        "title": "Read both staves",
        "text": "Play together the notes that cross the gold line at the same time.",
        "hint": "Start with two Es an octave apart."
      }
    ]
  }
}
