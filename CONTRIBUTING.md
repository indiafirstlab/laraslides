# Contributing to Laraslides

Thank you for helping. Bug reports, ideas, fixes and better wording are all welcome.

## Report a problem or share an idea

Open an [issue](https://github.com/indiafirstlab/laraslides/issues) and look for an existing one first. For a problem, please tell us:

- what you did, what you expected, and what happened instead
- your Laraslides version, computer system and browser
- your phone and its browser, if the problem is with the remote

Do not report security problems in an issue. Follow the [security policy](SECURITY.md) instead.

## Change the code

For a large change, open an issue first, so that we can agree on it before you spend time on it.

1. Fork the repository and install the app with the steps in the [README](README.md#install).
2. Make a branch from the default branch:

    ```bash
    git switch -c fix-phone-reconnect
    ```

3. Make your change. Follow the style of the files around it, and add or update a test when you change how the app behaves on the server.
4. Tidy up the code:

    ```bash
    composer lint
    npm run check:fix
    ```

5. Run every check. GitHub runs the same ones on your pull request:

    ```bash
    composer ci:check
    ```

    If the app is running, wait a few seconds after your last change. A test can fail while the pages are being rebuilt.

6. Open a pull request. Say what changed and why, and add a picture if it changes how something looks.

Try changes to the remote with a real phone if you can, held both upright and sideways.

## Versions

- Fixes and new features go to the default branch, for example `1.x`.
- Changes that people must act on wait for the next big version, for example `2.x`.

## Licence

By contributing, you agree that your work is shared under the [MIT licence](LICENSE).
