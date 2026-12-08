# Start here: making your first quiz

Trivia Studio lets you build a quiz game like Kahoot: questions, pictures, colours and backgrounds, then play it on a big screen.

## 1. Open it

Double-click **`app/index.html`**. It opens in your web browser. Nothing to install, and nothing is sent anywhere: your quizzes are saved in that browser on this computer.

(The fonts load from the internet the first time. Without a connection the app still works, with plainer fonts.)

## 2. Make a quiz

On the first screen pick one of:

- **Blank quiz**: start empty.
- **Board game**: a Jeopardy-style board of topics and point values. Choose **Empty board** or **Sample board**.
- **Sample quiz**: a finished quiz to look at, play and change.
- **Import a file**: open a `.trivia.json` quiz someone gave you, or a filled-in spreadsheet.

### Or write it in a spreadsheet

Rather type your questions in Excel? Click **Template** (top right) and pick **Quiz spreadsheet** or **Board game spreadsheet**. Its first tab, **How to use**, explains every column, what to fill in for each question type, and which play mode suits it. Fill in the **Quiz** and **Questions** tabs, save, then click **Import** and choose the file. Trivia Studio lists any row it could not fully use so you can fix it in the editor.

## 3. Build it

The editor has three columns:

| Left | Middle | Right |
|---|---|---|
| your questions, in order. Drag to reorder, **+ Add question** for more | the question as players will see it. Click any text to type | settings: **Question**, **Theme**, **Game** tabs |

- **Write the question**: click "Click here and type your question…" on the slide.
- **Answers**: type in the coloured boxes, then click the circle on the right answer (it turns into a tick). You can mark more than one.
- **Picture**: click the picture area, drag a photo onto it, or paste one (Ctrl+V). Use **Show whole image** / **Fill the space** to choose how it sits.
- **Timer and points**: click the clock or star badges on the slide, or use the Question tab.
- **Question types**: Quiz (pick answers), True or False, Type answer (players type it, small typos are forgiven), Info slide (just text and a picture).
- **Fun fact**: shown after the answer is revealed.

### Building a board game

A board game shows a grid: one column per **topic**, one row per **point value** (100, 200, 300…). Each square holds one question.

- On the board, click a **topic name** or a **points value** to rename it. **+ Topic** and **+ Add a row** add more (up to 8 of each); the **×** on a topic or row removes it (its questions move off the board, nothing is deleted).
- The **Board** tab on the right sets the size and offers point ladders (100, 200, 300… or 10, 20, 30…).
- Click an **empty square** to write its question; **Back to the board** returns. In the Question tab, **On the board** moves a question to another square.
- Any quiz can become a board: Game tab, **Game style**, **Board**.

## 4. Make it look good

Open the **Theme** tab:

- Click a **preset** for an instant look, or **Surprise me**.
- **Background**: one colour, a gradient, or your own picture (with blur and darkening so text stays readable).
- **Boxes**, **Style** sets the look of the question box: **White**, **Tinted** (a shade of the background) or **Outline**.
- **Pattern** and **Floating shapes** add movement.
- Pick a **font**, the **text** and **highlight** colours, and the **answer colours**.

Everything changes live on the slide.

## 5. Play

Press **Play** at the top.

- **Solo**: answer on this computer. Faster answers score more; streaks add a bonus.
- **Group, one screen**: put it on a big screen. Everyone answers out loud or on paper, and the host taps who got it right. A leaderboard shows between questions and a podium at the end.
- **Live, on phones**: like Kahoot, for a room of 10 or more. Everyone answers on their own phone, faster answers score more, and each phone shows its score and place. See below.
- **Slideshow**: like a PowerPoint of questions. You read each one out, then click **Reveal answer**. No timer, no scores. Turn on **Show the answer choices** to show the options too. Arrow keys go forward and back.
- **Board game** (board quizzes): add your teams. A team picks a topic and value, you read the question, **Reveal answer**, then tap who got it right (with **Wrong answers lose points** on, tap twice for wrong). The team wins the points and the square greys out. The **−**/**+** next to each team fixes a score by hand.

Keys while playing: **1-6** pick an answer (Board game: mark a team), **Enter** or **Space** goes on, **←** goes back in Slideshow, **Esc** leaves.

### Playing Live, on phones

1. Double-click **`Start live server.bat`** in the Trivia Studio folder. A black window opens: keep it open while you play. (It needs Python 3; the window says so if it is missing.)
2. The first time, Windows may ask whether Python may use the network: allow it on **private networks**.
3. In the app, press **Play**, choose **Live, on phones**, then **Start game**.
4. The screen shows an address (like `192.168.1.20:8765/join`) and a 6-digit **PIN**. Players open the address on their phone, type the PIN and a nickname, and appear on screen. Click a name to remove it.
5. Press **Start game**. When everyone has answered (or time runs out) the answer shows, with how many picked each option.

Phones must be on the **same Wi-Fi** as this computer. Guest or office networks sometimes block phones from reaching each other; a phone hotspot or home router works. If the first address does not load, try the others listed under it. Chrome may ask the first time whether the page may reach devices on your local network: allow it.

## Handy keys in the editor

| Keys | Does |
|---|---|
| Ctrl+Z / Ctrl+Y | undo / redo |
| Ctrl+D | duplicate the question |
| Ctrl+Enter | preview this question |
| Up / Down | previous / next question |

## Keeping and sharing quizzes

Quizzes save automatically, but only in this browser. To keep one safe or send it to someone, use **Export** (Game tab, or the ⋯ menu on the quiz card). It downloads a `.trivia.json` file; keep it in the [quizzes](quizzes/) folder. To open one, use **Import a file** on the first screen, or drag the file onto it. The same works for a filled-in spreadsheet (`.xlsx` or `.csv`).

## Asking an AI agent to write a quiz

Ask for it in plain words, for example: *"Write a 10-question quiz about the solar system, space theme, two picture-free true/false questions."* The agent follows [quizzes/CONTEXT.md](quizzes/CONTEXT.md), checks the file, and you import it.
