# Trivia Studio

Build Kahoot-style trivia quizzes in your browser and play them on a big screen: questions, pictures, themes
and backgrounds, plus a Jeopardy-style board game. Nothing to install, and nothing is sent anywhere.

## Try it

1. Download or clone this repo.
2. Double-click `app/index.html`. It opens in your browser.
3. Pick **Sample quiz** to see one, or **Blank quiz** to start your own.

Only Live mode (players answer on their phones) needs more: run `Start live server.bat` (Python 3).

## Share it with GitHub Pages

The included GitHub Actions workflow publishes the `app/` folder when changes are pushed to `main`.

1. Push this repository to GitHub.
2. In the repository, open **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**.
3. Open the **Actions** tab and wait for **Deploy Trivia Studio to GitHub Pages** to finish. You can also start it with **Run workflow**.
4. Share the Pages address shown in the completed workflow or under **Settings → Pages**. It usually looks like `https://<owner>.github.io/<repository>/`.

The shared site includes the quiz builder and Solo, Group, Slideshow, and Board modes. Live mode needs a separately hosted server, and quizzes saved in your browser are not automatically shared with visitors.

## Read next

| If you want to | Open |
|---|---|
| make and play your first quiz, step by step | [START-HERE.md](START-HERE.md) |
| see how the parts fit and the two ways to make a quiz | [CONTEXT.md](CONTEXT.md) |
| write a quiz as a file, or check one | [quizzes/CONTEXT.md](quizzes/CONTEXT.md) |
| change the app itself | [app/CONTEXT.md](app/CONTEXT.md) |
| work on it with an AI coding agent | [AGENTS.md](AGENTS.md) (the agent reads it on its own) |
